"use client";
import { cachedList, rememberList } from "../list-add-queue.ts";
import { me as listAccount } from "../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { isGuest } from "../../../../local/adapters/unit_ea991d43e61385a6.ts";
import { visibleInterval } from "../visible-work.ts";
import { boardMeasurementHeld } from "../board-motion.ts";
import { inputSent, inputRefused, useUniversalReceiver } from "../universal-input.tsx";
import { spaceAccess } from "../space-access.ts";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toolOf } from "../modules.ts";
import { DEFAULT_GRID, SOMEDAY, WEEKDAYS, gridCell, gridWeekdays, instanceOf, isIsoDay, legacyRef, periodOf, plannerModules, rangeDays, slotRenames, templateOf, type Grid, type ToolOptions, type ToolSummary } from "../tools.ts";
import { parseWhen, type Item } from "../items.ts";
import { listKey, notifyList, subscribeList } from "../list-sync.ts";
import { act, dragAct, tz } from "./tools-api.ts";
import { useUndo } from "./undo.tsx";
import { type ToolMoreItem } from "./ToolMoreMenu.tsx";
import { ToolFrame } from "./ToolFrame.tsx";
import { isPublicView } from "../public/public-mode.ts";
import { useWidget, focusToolForDrag } from "../widget-context.tsx";
import { isOffline, loadTrouble, offlineOr, useMessageCard, useTrouble } from "../tool-alert.tsx";
import { ToolSaveStatus, useToolOptions } from "./useToolOptions.tsx";
import { EditorNotice } from "./EditorNotice.tsx";
import { subscribeTools } from "../tools-store.ts";
import { TOOL_HUES, hueHex } from "../tool-palette.ts";
import { WIcon } from "../WIcon.tsx";
import { TimePicker } from "../TimePicker.tsx";
import { CHROME } from "../icons.ts";
import PlannerSettings, { plannerText, plannerTextPatch } from "../PlannerSettings.tsx";
import { PlanCollection, type CollectionHeader } from "./planner/collection.tsx";
import { printPlan } from "./planner/print.ts";
import { ACTUAL, PARTY, PLANNED, PlanField, RSVP, fieldDraft, parseField } from "./planner/fields.tsx";
import { fieldText, type FieldDef } from "../planner-fields.ts";
import { KeyboardAwareComposer } from "../KeyboardAwareComposer.tsx";
import { ButtonRow, Btn, IconBtn, SK } from "./studio/Studio.tsx";
import "./planner.css";
import { PLANNER_BODY_LOOKS, finishedStage, isCountdownLook, plannerLook } from "../planner-format.ts";
import { PLANNER_LOOKS, type GridLook } from "./planner/index.ts";
import { positionTreeCopy, useTreeDrag, type TreeDestination } from "./useTreeDrag.ts";
import type { TreeDrop } from "../tree-drag.ts";
import type { AdderOptions, LineOptions, PlannerLookProps, PlannerPageLayout, PlannerRow } from "./planner/types.ts";
import { PLAN_RANGES, PlannerHistoryPage, PlannerStatsPage, type PlanGroup, type PlanLine, type PlanRange } from "./planner/pages.tsx";
import { Seg } from "./tracker-kit.tsx";
import { useTabbedScrollUnder } from "../compose-foot.ts";
import { Milestones } from "./planner/milestones.tsx";
import { DatePicker, toYmd } from "../DatePicker.tsx";
import { useToolPrefs } from "../tool-prefs.ts";
import { playDoneSound } from "../todo-prefs.ts";
import PanelLoader from "../PanelLoader.tsx";
import { currentNamespace } from "../persist.ts";
import { useLocalDraft } from "../draft-store.ts";
import { useFieldErrors } from "../field-errors.tsx";
import { keepKeyboard } from "../phone-viewport.ts";
import BusyLabel from "../BusyLabel.tsx";
import { revealSoon } from "./reveal.ts";
import "./planner/quality.css";
type Row = PlannerRow;
const inlinePage: PlannerPageLayout = (content, head, foot) => <>{head}{content}{foot}</>;
type PlannerEntryDraft = {
    text: string;
    adding: {
        row: string;
        slot: string;
        time?: string;
    } | null;
    offset: number;
};
const EMPTY_PLANNER_DRAFT: PlannerEntryDraft = { text: "", adding: null, offset: 0 };
function parsePlannerEntry(value: unknown): PlannerEntryDraft | null {
    if (!value || typeof value !== "object")
        return null;
    const d = value as Partial<PlannerEntryDraft>;
    return typeof d.text === "string" && typeof d.offset === "number" && Number.isFinite(d.offset)
        && (d.adding === null || (typeof d.adding?.row === "string" && typeof d.adding.slot === "string"
            && (d.adding.time === undefined || typeof d.adding.time === "string"))) ? d as PlannerEntryDraft : null;
}
const REPEAT_ICON = "M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3";
const NOTE_ICON = "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5";
const PN_SHORT = 440;
const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dayOfLine = (it: Item) => it.day || (it.dueAt ? isoOf(new Date(it.dueAt * 1000)) : undefined);
const mondayOf = (d: Date) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return addDays(x, -((x.getDay() + 6) % 7)); };
function weekNo(d: Date) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - day + 3);
    const first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((t.getTime() - first.getTime()) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
}
const monthDay = (d: Date) => d.toLocaleDateString([], { day: "numeric", month: "short" });
const dayNo = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86400000;
function rangeNote(r: {
    start: string;
    end: string;
}, todayIso: string) {
    const n = dayNo(r.end) - dayNo(r.start) + 1, days = `${n} ${n === 1 ? "day" : "days"}`;
    if (todayIso < r.start) {
        const k = dayNo(r.start) - dayNo(todayIso);
        return `Starts in ${k} ${k === 1 ? "day" : "days"} · ${days}`;
    }
    if (todayIso > r.end)
        return `Ended · ${days}`;
    return `Day ${dayNo(todayIso) - dayNo(r.start) + 1} of ${n}`;
}
function RangePrompt({ canEdit, onSet }: {
    canEdit: boolean;
    onSet: (r: {
        start: string;
        end: string;
    }) => void;
}) {
    const [start, setStart] = useState(""), [end, setEnd] = useState("");
    const check = useFieldErrors({ start: !start && "Choose the first day.", end: !end ? "Choose the last day." : end < start && "Last day must follow the first day." });
    return <EditorNotice fallback={<div className="pn-range"><p><b>No dates yet</b></p></div>}><div className="pn-range">
    <p><b>When is it?</b><small>Choose the first and the last day. You can change them in settings.</small></p>
    {canEdit ? <div className="pn-range-row">
      <div className="pn-edfield"><span>First day</span><DatePicker value={start} onChange={setStart} label="First day" placeholder="Choose" className="pn-timepick"/></div>
      <div className="pn-edfield"><span>Last day</span><DatePicker value={end} onChange={setEnd} label="Last day" placeholder="Choose" className="pn-timepick"/></div>
      <Btn tone="primary" onClick={() => {
                if (!check.stop())
                    onSet({ start, end });
            }}>Set dates</Btn>
      <div className="pq-error" role="alert">{check.tried && (check.error("start") || check.error("end"))}</div>
    </div> : <small>The owner hasn’t set the dates yet.</small>}
  </div></EditorNotice>;
}
const clock = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
const endOf = (hhmm: string, mins: number) => { const [h, m] = hhmm.split(":").map(Number); const t = (h * 60 + m + mins) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };
const lengthOf = (mins: number) => mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ""}`;
const hueStyle = (hex: string | null | undefined): CSSProperties | undefined => (hex ? ({ ["--pn-hue" as string]: hex }) : undefined);
const SLOT_HUES = ["amber", "mint", "sky", "violet", "rose", "teal", "orange", "pink"];
const slotHue = (i: number) => hueHex(SLOT_HUES[i % SLOT_HUES.length]);
export default function PlannerBody({ wkey }: {
    wkey: string;
}) {
    const toolId = instanceOf(wkey);
    const inRef = toolOf(wkey) ?? legacyRef("planner");
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const [collectionHeader, setCollectionHeader] = useState<CollectionHeader | null>(null);
    const canEdit = widget?.canEdit ?? true;
    const canConfigure = canEdit && spaceAccess().access === "owner";
    const [firstCopy] = useState(() => !isPublicView() && !isGuest() && listAccount() && inRef ? cachedList(listAccount(), "planner", inRef) : null);
    const firstTool = firstCopy?.tool as {
        id?: string;
        name?: string;
        preset?: string;
        options?: ToolOptions;
    } | undefined;
    const options = useToolOptions("planner", inRef, firstTool?.options ?? { listView: "grid", grid: DEFAULT_GRID });
    const { opts, receiveOptions, version: optionsVersion, pending: optionsPending } = options;
    const [items, setItems] = useState<Item[] | null>(() => firstCopy ? firstCopy.items as Item[] : null);
    const [ticked, setTicked] = useState<ReadonlyMap<string, boolean>>(new Map());
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), everLoaded = useRef(!!firstCopy);
    const [busy, setBusy] = useState(false);
    const entryDraft = useLocalDraft(`${currentNamespace()}planner_entry_${widget?.id ?? wkey}_${inRef}`, EMPTY_PLANNER_DRAFT, parsePlannerEntry);
    const { text: draft, adding, offset } = entryDraft.value;
    const setDraft = (text: string) => entryDraft.change(d => ({ ...d, text }));
    const setAdding = (adding: PlannerEntryDraft["adding"]) => entryDraft.change(d => ({ ...d, adding }));
    const setOffset = (value: number | ((previous: number) => number)) => entryDraft.change(d => ({ ...d, offset: typeof value === "function" ? value(d.offset) : value }));
    const [page, setPage] = useState<"plan" | "history" | "stats">("plan");
    const [statRange, setStatRange] = useState<PlanRange>("30d");
    const [lists, setLists] = useState<ToolSummary[]>([]);
    const [editing, setEditing] = useState<string | null>(null);
    const held = useRef(0);
    const scroller = useRef<HTMLDivElement>(null);
    const [toolName, setToolName] = useState(firstTool?.name ?? "Planner"), [toolPreset, setToolPreset] = useState<string | null>(firstTool?.preset ?? null);
    const plannerPrefs = useToolPrefs().planner;
    useEffect(() => subscribeTools((s) => {
        const t = s.tools.find((x) => x.id === toolId);
        if (t) {
            setToolName(t.name);
            setToolPreset(templateOf(t));
        }
        setLists(s.tools.filter((x) => x.kind === "todo"));
    }), [toolId]);
    const [note, setNote] = useState<string | null>(null);
    const writeLock = useRef(false), writeVersion = useRef(0), alive = useRef(true);
    const root = useRef<HTMLDivElement>(null);
    const tabbed = useTabbedScrollUnder(root);
    const [width, setWidth] = useState(640);
    const { arm: armUndo, node: undoNode } = useUndo();
    const [todayIso, setTodayIso] = useState(() => isoOf(new Date()));
    const [nowMin, setNowMin] = useState(() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); });
    useEffect(() => {
        if (!(widget?.visible ?? widget?.active ?? true))
            return;
        return visibleInterval(() => { const d = new Date(); setTodayIso(isoOf(d)); setNowMin(d.getHours() * 60 + d.getMinutes()); }, 60000, true);
    }, [widget?.visible, widget?.active]);
    const grid: Grid = opts.grid ?? DEFAULT_GRID;
    const pm = useMemo(() => plannerModules(opts), [opts]);
    const period = periodOf(opts), range = period === "range" ? opts.range ?? null : null;
    const dated = pm.has("dated") || period === "range", someday = pm.has("someday"), times = pm.has("time");
    const flags = useMemo(() => ({ dated, someday }), [dated, someday]);
    const qtyOn = (opts.features ?? []).includes("qty");
    const look = plannerLook(opts);
    const collection = !PLANNER_BODY_LOOKS.has(look);
    const lastStage = finishedStage(opts, look);
    const mealLook = look === "meals" || look === "dinners";
    const secNames = opts.sections ?? [];
    const wedding = secNames.includes("Budget") && secNames.includes("Guest list") && (toolPreset === "wedding" || secNames.includes("Wedding week"));
    const [reload, setReload] = useState(0);
    const syncKey = useMemo(() => listKey("planner", inRef), [inRef]);
    const origin = useRef<string | null>(null);
    const refresh = useCallback(() => setReload((n) => n + 1), []);
    useEffect(() => {
        const sub = subscribeList(syncKey, refresh, widget?.id);
        origin.current = sub.origin;
        return () => { origin.current = null; sub.off(); };
    }, [syncKey, refresh, widget?.id]);
    useEffect(() => {
        alive.current = true;
        const ctl = new AbortController();
        const version = writeVersion.current, settingsVersion = optionsVersion.current;
        const read = async () => {
            for (let attempt = 0; attempt < 3; attempt++) {
                if (attempt && isOffline())
                    return null;
                if (attempt)
                    await new Promise((done) => setTimeout(done, 1500 * attempt));
                if (ctl.signal.aborted)
                    return null;
                const r = await act({ do: "read", tool: "planner", in: inRef, data: { tz: tz() } }, ctl.signal);
                if (r)
                    return r;
            }
            return null;
        };
        void read().then((r) => {
            if (ctl.signal.aborted || !alive.current || writeLock.current || held.current > 0 || version !== writeVersion.current)
                return;
            if (r) {
                setItems((r.data.items as Item[]) ?? []);
                setTicked(new Map());
                const t = r.data.tool as {
                    id?: string;
                    options?: ToolOptions;
                } | undefined;
                if (!isPublicView() && !isGuest() && listAccount()) {
                    rememberList(listAccount(), "planner", inRef, r.data);
                    if (t?.id && t.id !== inRef)
                        rememberList(listAccount(), "planner", t.id, r.data);
                }
                if (t?.options)
                    receiveOptions(t.options, settingsVersion);
                everLoaded.current = true;
                loadCard(null);
            }
            else if (!everLoaded.current)
                loadCard({ text: loadTrouble("planner"), retry: refresh });
        });
        return () => { alive.current = false; ctl.abort(); };
    }, [inRef, reload, receiveOptions, optionsVersion, loadCard, refresh, todayIso]);
    useLayoutEffect(() => {
        const el = root.current;
        if (!el)
            return;
        const n = grid.cols.length;
        const cuts = [540, 560, 650, 720, 760, Math.max(560, 96 + n * 125),
            Math.max(620, 110 + n * 150), Math.max(640, 110 + n * 160), Math.max(660, 110 + n * 108)];
        const fitWidth = (w: number) => isCountdownLook(look) ? Math.round(w) :
            Math.max(0, ...cuts.filter(cut => Math.round(w) >= cut));
        let previous: number | undefined;
        if (!boardMeasurementHeld(el)) {
            previous = fitWidth(el.clientWidth);
            setWidth(previous);
        }
        const ro = new ResizeObserver(([e]) => {
            if (!e.contentRect.width)
                return;
            const next = fitWidth(e.contentRect.width);
            if (next !== previous) {
                previous = next;
                setWidth(next);
            }
            el.toggleAttribute("data-pn-short", e.contentRect.height < PN_SHORT);
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, [items === null, grid.cols.length, look]);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const write = useCallback((body: Record<string, unknown>, failure: string) => {
        if (!canEdit || optionsPending.current)
            return Promise.resolve(null);
        const run = async () => {
            writeVersion.current += 1;
            writeLock.current = true;
            setBusy(true);
            setErr(null);
            let refusal = "";
            const r = await act({ tool: "planner", in: inRef, ...body }, undefined, message => { refusal = message; });
            writeLock.current = false;
            setBusy(false);
            if (!alive.current)
                return r;
            if (r) {
                notifyList(syncKey, origin.current);
                refresh();
            }
            else
                setErr(refusal || offlineOr(failure));
            return r;
        };
        const next = queue.current.then(run, run);
        queue.current = next.catch(() => null);
        return next;
    }, [canEdit, inRef, optionsPending, syncKey, refresh]);
    const now = new Date(`${todayIso}T12:00:00`), todayWd = WEEKDAYS[(now.getDay() + 6) % 7];
    let rows: Row[];
    if (period === "range")
        rows = range ? rangeDays(range).map((iso) => {
            const d = new Date(`${iso}T12:00:00`);
            return { key: iso, weekday: WEEKDAYS[(d.getDay() + 6) % 7], label: d.toLocaleDateString([], { weekday: "short" }), sub: String(d.getDate()), today: iso === todayIso, date: d };
        }) : [];
    else if (grid.rows === "day") {
        const d = addDays(now, offset);
        rows = dated ? [{ key: isoOf(d), weekday: "Today", label: d.toLocaleDateString([], { weekday: "long" }), sub: monthDay(d), today: isoOf(d) === todayIso, date: d }]
            : [{ key: "Today", weekday: "Today", label: "Today", today: true }];
    }
    else if (!dated)
        rows = gridWeekdays(grid).map((wd) => ({ key: wd, weekday: wd, label: wd, today: wd === todayWd }));
    else {
        const mon = addDays(mondayOf(now), offset * 7);
        rows = gridWeekdays(grid).map((wd, i) => { const d = addDays(mon, i); return { key: isoOf(d), weekday: wd, label: wd, sub: String(d.getDate()), today: isoOf(d) === todayIso, date: d }; });
    }
    const current = period === "range" || !dated || offset === 0;
    const allItems = useMemo(() => (items ?? []).map(it => ticked.has(it.id) ? { ...it, done: ticked.get(it.id)! } : it), [items, ticked]);
    const top = useMemo(() => allItems.filter(it => !it.parentId), [allItems]);
    const cellOf = (it: Item) => gridCell(grid, dayOfLine(it), it.slot, flags);
    const cells = useMemo(() => {
        const out = new Map<string, Item[]>();
        for (const it of top) {
            if (!dated && mealLook && it.day && /^\d{4}-\d{2}-\d{2}$/.test(it.day))
                continue;
            const c = gridCell(grid, dayOfLine(it), it.slot, flags), key = JSON.stringify([c.day, c.slot]);
            const bucket = out.get(key);
            if (bucket)
                bucket.push(it);
            else
                out.set(key, [it]);
        }
        for (const bucket of out.values())
            bucket.sort((a, b) => (times ? (a.time ?? "99").localeCompare(b.time ?? "99") : 0) || a.position - b.position);
        return out;
    }, [top, grid, flags, times, dated, mealLook]);
    const order = (a: Item, b: Item) => (times ? (a.time ?? "99").localeCompare(b.time ?? "99") : 0) || a.position - b.position;
    const linesIn = (row: Row, slot: string) => {
        const one = cells.get(JSON.stringify([row.key, slot])) ?? [];
        if (!dated)
            return one;
        const repeatKey = grid.rows === "day" ? "Today" : row.weekday;
        const stored = repeatKey === row.key ? [] : cells.get(JSON.stringify([repeatKey, slot])) ?? [];
        const repeat = current ? stored : stored.map((it) => it.done ? { ...it, done: false } : it);
        return repeat.length ? [...one, ...repeat].sort(order) : one;
    };
    const somedayLines = someday ? top.filter((it) => cellOf(it).day === SOMEDAY).sort(order) : [];
    const outside = range ? top.filter((it) => { const d = cellOf(it).day; return isIsoDay(d) && (d < range.start || d > range.end); }).sort((a, b) => (cellOf(a).day < cellOf(b).day ? -1 : 1)) : [];
    const repeating = (it: Item) => dated && !isIsoDay(cellOf(it).day) && cellOf(it).day !== SOMEDAY;
    const addLock = useRef(false), collectionInput = useRef<(() => Promise<boolean>) | null>(null);
    const add = async (row: Row | null, slot: string, text: string, extra?: Record<string, unknown>) => {
        const t = text.replace(/\s+/g, " ").trim();
        if (!t)
            return inputRefused("Enter a planner item.");
        if (addLock.current)
            return inputRefused("An item is being added. Your input is kept.");
        const submitted = entryDraft.value;
        addLock.current = true;
        const length = times && extra?.time && extra.mins === undefined ? { mins: plannerPrefs.block } : {};
        let r: Awaited<ReturnType<typeof write>>;
        try {
            r = await write({ do: "add", data: { items: [{ text: t, day: row ? row.key : SOMEDAY, slot, ...extra, ...length }], tz: tz() } }, "Couldn’t add that. Check your connection and try again.");
        }
        finally {
            addLock.current = false;
        }
        if (r) {
            const made = (r.data.items as Item[] | undefined) ?? [];
            if (made.length)
                setItems(xs => { const ids = new Set(made.map(it => it.id)); return [...(xs ?? []).filter(it => !ids.has(it.id)), ...made]; });
            const id = made[0]?.id;
            if (id)
                revealSoon(() => scroller.current?.querySelector<HTMLElement>(`[data-id="${id}"]`));
        }
        if (r && submitted.text === text) {
            entryDraft.clear(submitted);
            entryDraft.display(current => JSON.stringify(current) === JSON.stringify(submitted) ? { ...current, text: "" } : current);
        }
        return r ? inputSent() : inputRefused("Could not add that planner item. Your input is kept in this app.");
    };
    useUniversalReceiver({ text: setDraft, send: () => {
            if (collection && collectionInput.current)
                return collectionInput.current().then(ok => ok ? inputSent() : inputRefused("Couldn’t add this plan. Your input is kept."));
            if (isCountdownLook(look))
                return addDated(draft).then(ok => ok ? inputSent() : inputRefused("Couldn’t add this milestone. Your input is kept."));
            const targetRow = rows.find(row => row.key === adding?.row) ?? rows.find(row => row.today) ?? rows[0] ?? null;
            const slot = adding?.slot ?? grid.cols[0];
            return add(targetRow, slot, draft, adding?.time ? { time: adding.time } : undefined);
        }, unavailable: items === null ? "This planner is still loading." : undefined });
    const tick = async (it: Item) => {
        const next = !it.done;
        if (next && plannerPrefs.sound)
            playDoneSound();
        setTicked((m) => new Map(m).set(it.id, next));
        const r = await write({ do: "done", data: { match: it.id, done: next, tz: tz() } }, "Couldn’t save that. Try again.");
        if (!r)
            setTicked((m) => { const n = new Map(m); n.delete(it.id); return n; });
    };
    const update = async (it: Item, patch: Record<string, unknown>) => write({ do: "update", data: { match: it.id, ...patch, tz: tz() } }, "Couldn’t save that line. Check the details and try again.");
    const updateItem = async (it: Item, patch: Record<string, unknown>): Promise<boolean> => {
        const anchorId = typeof patch.after === "string" ? patch.after : typeof patch.before === "string" ? patch.before : null;
        if (anchorId) {
            setItems(xs => {
                if (!xs)
                    return xs;
                const sibs = xs.filter(x => (x.parentId ?? null) === (it.parentId ?? null) && x.id !== it.id).sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1));
                const i = sibs.findIndex(x => x.id === anchorId);
                if (i < 0)
                    return xs;
                const slot = i + (patch.after !== undefined ? 1 : 0), lower = sibs[slot - 1], upper = sibs[slot];
                const lo = lower?.position ?? (upper?.position ?? 1) - 2, hi = upper?.position ?? (lower?.position ?? -1) + 2;
                return xs.map(x => x.id === it.id ? { ...x, position: (lo + hi) / 2 } : x);
            });
            const r = await update(it, patch);
            if (!r)
                refresh();
            return !!r;
        }
        setItems(xs => xs?.map(x => x.id !== it.id ? x : {
            ...x,
            ...(typeof patch.text === "string" ? { text: patch.text } : {}),
            ...(patch.at !== undefined ? { dueAt: patch.at as number | null } : {}),
            ...(patch.section !== undefined ? { section: patch.section as string | null } : {}),
            ...(typeof patch.done === "boolean" ? { done: patch.done } : {}),
            ...(Array.isArray(patch.images) ? { images: patch.images as string[] } : {}),
            ...(patch.local_3e860f41a5ea !== undefined ? { local_3e860f41a5ea: (patch.local_3e860f41a5ea ?? undefined) as Item["local_3e860f41a5ea"] } : {}),
            ...(typeof patch.notes === "string" ? { notes: patch.notes } : {}),
        }) ?? null);
        const r = await update(it, patch);
        if (!r)
            refresh();
        return !!r;
    };
    const removing = useRef(new Set<string>());
    const remove = async (it: Item) => {
        if (removing.current.has(it.id))
            return;
        removing.current.add(it.id);
        const r = await write({ do: "remove", data: { match: it.id } }, "Couldn’t remove that line. Try again.");
        removing.current.delete(it.id);
        if (!r)
            return;
        setEditing(null);
        const gone = (r.data.items as Item[] | undefined) ?? [it];
        const removed = new Set(gone.map(g => g.id));
        setItems(xs => xs?.filter(x => !removed.has(x.id)) ?? null);
        restoreRemoved(gone, `Removed “${it.text.length > 24 ? `${it.text.slice(0, 23)}…` : it.text}”`);
    };
    const restoreRemoved = (gone: Item[], text: string) => {
        const restored = new Map<string, string>();
        armUndo({ text, run: async () => {
                const todo = gone.filter(g => !restored.has(g.id));
                while (todo.length) {
                    const at = todo.findIndex(g => !g.parentId || restored.has(g.parentId) || !gone.some(x => x.id === g.parentId));
                    if (at < 0)
                        return false;
                    const g = todo.splice(at, 1)[0];
                    const r = await write({ do: "add", data: { ...(g.parentId ? { under: restored.get(g.parentId) ?? g.parentId } : {}), items: [{ text: g.text, at: g.dueAt, section: g.section, priority: g.priority,
                                    day: g.day == null ? g.day : cellOf(g).day, slot: g.slot, position: g.position, time: g.time, mins: g.mins, colour: g.colour, place: g.place, who: g.who,
                                    notes: g.notes ?? undefined, images: g.images, local_3e860f41a5ea: g.local_3e860f41a5ea, qty: g.qty, f: g.f, done: g.done, doneAt: g.doneAt, history: g.history }], tz: tz() } }, "Couldn’t restore that item. Try Undo again.");
                    if (!r)
                        return false;
                    const made = ((r.data.items as Item[] | undefined)?.[0] ?? r.data.item as Item | undefined)?.id;
                    if (!made)
                        return false;
                    restored.set(g.id, made);
                }
                return true;
            } });
    };
    const cellKey = (row: Row | null, slot: string) => `${row?.key ?? SOMEDAY}|${slot}`;
    const dropLine = async (id: string, target: TreeDrop): Promise<boolean> => {
        const it = top.find((x) => x.id === id);
        if (isCountdownLook(look)) {
            const anchor = top.find(row => row.id === target.id);
            if (!it || !anchor || it.dueAt !== anchor.dueAt)
                return false;
            const result = await write({ do: 'update', data: { match: id, [target.below ? 'after' : 'before']: target.id } }, 'Couldn’t move that milestone. Try again.');
            if (result)
                refresh();
            return !!result;
        }
        if (collection) {
            const p = target.placement as {
                section?: string;
                at?: number | null;
            };
            if (!it)
                return false;
            const section = p.section && (opts.sections ?? ["To do", "Doing", "Done"]).includes(p.section) ? p.section : undefined;
            const calendar = look === "calendar" || look === "content";
            setItems(xs => xs?.map(x => x.id === id ? { ...x, ...(section ? { section } : {}), ...(p.at !== undefined ? { dueAt: p.at } : {}) } : x) ?? null);
            const data = calendar ? { match: id, ...(section ? { section } : {}), ...(p.at !== undefined ? { at: p.at } : {}) }
                : { match: id, ...(target.id ? { [target.below ? "after" : "before"]: target.id } : { after: "" }), ...(section ? { placement: { section } } : {}) };
            const r = await write({ do: "update", data }, "Couldn’t move that item. Try again.");
            if (!r)
                refresh();
            return !!r;
        }
        const p = target.placement as {
            day?: unknown;
            slot?: unknown;
        };
        if (!it || typeof p.day !== "string" || typeof p.slot !== "string")
            return false;
        const row = rows.find((r) => r.key === p.day) ?? null;
        const day = p.day === SOMEDAY ? SOMEDAY : dated && repeating(it) && grid.rows === "week" && row ? row.weekday : p.day;
        const slot = p.slot;
        const cell = (row ? linesIn(row, slot) : somedayLines.filter((x) => cellOf(x).slot === slot)).filter((x) => x.id !== id);
        const at = target.id ? cell.findIndex((x) => x.id === target.id) + Number(target.below) : 0;
        const lower = cell[at - 1], upper = cell[at];
        const position = lower && upper ? (lower.position + upper.position) / 2 : lower ? lower.position + 1 : upper ? upper.position - 1 : it.position;
        setItems((xs) => (xs ?? []).map((x) => (x.id === id ? { ...x, day, slot, position } : x)));
        const r = await write({ do: "update", data: { match: id, ...(target.id ? (target.below ? { after: target.id } : { before: target.id }) : { after: "" }), placement: { day, slot } } }, "Couldn’t move that line. Refresh and try again.");
        if (!r)
            refresh();
        return !!r;
    };
    const copyLine = async (id: string, target: TreeDrop, destination: TreeDestination): Promise<boolean> => {
        const it = top.find((x) => x.id === id);
        if (!it || !destination.valid())
            return false;
        const p = target.placement as {
            day?: string;
            slot?: string;
            section?: string;
            at?: number | null;
        };
        const line = destination.kind === "planner"
            ? { text: it.text, day: p.day, slot: p.slot, section: p.section, at: p.at !== undefined ? p.at : it.dueAt ?? undefined, priority: it.priority ?? undefined, f: it.f ?? undefined, place: it.place ?? undefined, who: it.who ?? undefined, qty: it.qty ?? undefined, time: it.time ?? undefined, mins: it.mins ?? undefined, colour: it.colour ?? undefined, notes: it.notes || undefined }
            : destination.kind === "note" ? { text: it.notes ? `${it.text}\n${it.notes}` : it.text }
                : { text: it.text, section: p.section, day: p.day, slot: p.slot, at: p.at !== undefined ? p.at : it.dueAt ?? undefined };
        destination.hold();
        try {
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
    const treeDrag = useTreeDrag({
        maxDepth: 1,
        tool: toolId ? { id: toolId, name: toolName, kind: "planner", refresh, paint: () => { }, remove: () => { } } : undefined,
        onTransfer: copyLine,
        undo: armUndo,
        acceptDrop: (id, target) => {
            const source = top.find(row => row.id === id), anchor = top.find(row => row.id === target.id);
            if (isCountdownLook(look))
                return !!source && source.dueAt === anchor?.dueAt;
            if (!times || collection || !source)
                return true;
            const p = target.placement, row = rows.find(row => row.key === p.day);
            const siblings = (row ? linesIn(row, p.slot ?? grid.cols[0]) : somedayLines.filter(it => cellOf(it).slot === p.slot)).filter(it => it.id !== id);
            const index = target.id ? siblings.findIndex(it => it.id === target.id) + Number(target.below) : 0;
            const time = source.time ?? '99', before = siblings[index - 1]?.time ?? (index > 0 ? '99' : ''), after = siblings[index]?.time ?? '99';
            return index >= 0 && before <= time && time <= after;
        },
        onFocus: () => {
            if (widget)
                focusToolForDrag(widget.id);
        },
        root: scroller, enabled: canEdit && !!items && page === "plan" && (widget?.active ?? true),
        scope: JSON.stringify([syncKey, look, offset, grid, dated, someday, opts.sections]),
        blocked: () => editing !== null,
        onStart: () => { held.current += 1; writeVersion.current += 1; setEditing(null); },
        onEnd: () => { held.current = Math.max(0, held.current - 1); },
        onDrop: dropLine,
    });
    const renderLine = (it: Item, o: LineOptions = {}) => {
        const hue = o.hue !== undefined ? o.hue : pm.has("colour") ? hueHex(it.colour) : null;
        const lockedTick = !collection && !isCountdownLook(look) && repeating(it) && !current;
        const isDone = it.done && !lockedTick;
        const variant = o.variant ?? "row";
        const tickAt = o.tick ?? (variant === "row" ? "start" : variant === "bar" || variant === "chip" ? "none" : "end");
        const meta = [it.mins && !it.time ? lengthOf(it.mins) : null, it.place, it.who, qtyOn && it.qty ? it.qty : null].filter(Boolean).join(" · ");
        const span = times && it.time && (o.showTime ?? true) ? `${clock(it.time)}${it.mins ? `–${clock(endOf(it.time, it.mins))}` : ""}` : null;
        const custom = o.sub !== undefined || o.over !== undefined;
        const note = pm.has("notes") && it.notes ? <span className="pn-noteic" title="Has a note" aria-label="Has a note"><WIcon d={NOTE_ICON}/></span> : null;
        const tickEl = tickAt === "none" ? null : <button type="button" className="pn-tick" aria-pressed={isDone} aria-label={`${it.text}: ${isDone ? "done" : "not done"}${lockedTick ? " (this week’s tick)" : ""}`} disabled={!canEdit || lockedTick} onClick={() => void tick(it)}>{isDone && <WIcon d={CHROME.check}/>}</button>;
        return <div key={it.id} data-list-row="" data-id={it.id} data-list-depth="0" data-list-done={isDone ? "true" : undefined} data-list-drag-surface="" role="group" aria-label={it.text} tabIndex={canEdit ? 0 : undefined} onKeyDown={canEdit ? e => {
                if (e.target === e.currentTarget)
                    treeDrag.keyGrab(e, it.id);
            } : undefined} className={`pn-line pn-${variant} tick-${tickAt}${isDone ? " done" : ""}${hue ? " hued" : ""}${o.className ? ` ${o.className}` : ""}`} style={{ ...hueStyle(hue), ...o.style }} onPointerDown={canEdit ? (e) => treeDrag.drag(e, it.id) : undefined} onClickCapture={(e) => {
                if (treeDrag.consumeClick()) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}>
      <div className="pn-linecard" data-list-card="">
        {tickAt === "start" && tickEl}
        {o.index !== undefined && <span className="pn-stepn" aria-hidden="true">{o.index}</span>}
        {(variant === "card" || variant === "block") && <span className="pn-tile" aria-hidden="true">{initialOf(it.text)}</span>}
        <div className="pn-text" role="button" tabIndex={canEdit ? 0 : -1} aria-disabled={!canEdit || undefined} title={canEdit ? "Edit this line" : undefined} onPointerDown={canEdit ? e => treeDrag.pull(e, it.id) : undefined} onClick={() => canEdit && setEditing(it.id)} onKeyDown={(e) => {
                if (canEdit && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setEditing(it.id);
                }
            }}>
          {custom ? o.over && <small className="pn-over">{o.over}</small> : span && <time>{span}</time>}
          <span className="pn-words" data-list-text="">{it.text}{!collection && !isCountdownLook(look) && repeating(it) && <span className="pn-repeat" title={grid.rows === "day" ? "Every day" : `Every ${it.day}`} aria-label="Repeats"><WIcon d={REPEAT_ICON}/></span>}{custom && note}</span>
          {custom ? o.sub && <small className="pn-sub">{o.sub}</small> : (meta || note) && <small>{meta}{note}</small>}
          {(opts.fields ?? []).filter(f => f.show && it.f?.[f.id] !== undefined).map(f => <small className="pq-fieldchip" key={f.id}>{f.name}: {fieldText(f, it.f![f.id])}</small>)}
        </div>
        {o.aside}
        {tickAt === "end" && tickEl}
      </div>
      {!canEdit && it.notes && <details className="pq-readnotes"><summary>Notes</summary><p>{it.notes}</p></details>}
    </div>;
    };
    const renderAdder = (row: PlannerRow | null, slot: string, label: string, o: AdderOptions = {}) => {
        const key = `${row?.key ?? SOMEDAY}|${slot}|${o.time ?? ""}`, open = adding && `${adding.row}|${adding.slot}|${adding.time ?? ""}` === key;
        if (!canEdit)
            return null;
        return open ? <KeyboardAwareComposer dock="inline" className={`pn-add${o.className ? ` ${o.className}` : ""}`} onSubmit={(e) => { e.preventDefault(); void add(row, slot, draft, o.time ? { time: o.time } : undefined); }}>
      <input autoFocus aria-label={`Add to ${label}`} value={draft} placeholder={o.time ? `At ${clock(o.time)} — what?` : `Add to ${label}…`} maxLength={200} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => {
                if (e.key === "Escape") {
                    setAdding(null);
                    setDraft("");
                }
            }} onBlur={() => {
                if (!draft.trim())
                    setAdding(null);
            }}/>
      <Btn type="submit" {...keepKeyboard}>Add</Btn>
    </KeyboardAwareComposer> : <button type="button" className={`pn-addbtn${o.text ? " labelled" : ""}${o.className ? ` ${o.className}` : ""}`} aria-label={o.text ? `${o.text} (${label})` : `Add to ${label}`} onClick={() => { setAdding({ row: row?.key ?? SOMEDAY, slot, time: o.time }); setEditing(null); }}>
      <WIcon d={CHROME.plus}/><span>{o.text ?? "Add"}</span></button>;
    };
    const laneProps = (row: PlannerRow | null, slot: string, label: string) => ({
        "data-list-lane": cellKey(row, slot), "data-lane-label": label, "data-placement": JSON.stringify({ day: row?.key ?? SOMEDAY, slot }),
    });
    const progress = (row: PlannerRow) => {
        if (!pm.has("progress"))
            return null;
        const all = grid.cols.flatMap((c) => linesIn(row, c));
        return { done: all.filter((it) => it.done).length, total: all.length };
    };
    const monday = mondayOf(now);
    const dateOf = (row: PlannerRow) => row.date ?? (grid.rows === "day" ? now : addDays(monday, Math.max(0, (WEEKDAYS as readonly string[]).indexOf(row.weekday))));
    const addDated = async (typed: string, due?: string) => {
        const parsed = parseWhen(typed);
        const result = await add(null, "", parsed?.text || typed, parsed ? { at: parsed.at } : due ? { at: Math.floor(new Date(`${due}T23:59:00`).getTime() / 1000) } : undefined);
        return result.ok;
    };
    const sendShopping = async (listId: string, lines: string[]) => {
        const target = lists.find((l) => l.id === listId);
        if (!target || !lines.length)
            return false;
        const r = await act({ do: "add", tool: "todo", in: target.id, data: { items: lines.map((l) => ({ text: l })) } });
        if (!r) {
            setErr(offlineOr("Couldn’t add those. Check your connection and try again."));
            return false;
        }
        notifyList(listKey("todo", target.id));
        const ids = ((r.data.items as {
            id?: string;
        }[] | undefined) ?? []).map((x) => x.id).filter((x): x is string => !!x);
        armUndo({ text: `Added ${lines.length} to ${target.name}`, run: async () => {
                let ok = true;
                for (const id of ids)
                    ok = !!(await act({ do: "remove", tool: "todo", in: target.id, data: { match: id } })) && ok;
                notifyList(listKey("todo", target.id));
                return ok;
            } });
        return true;
    };
    const colHue = (i: number) => (grid.cols.length > 1 ? hueHex(grid.colMeta?.[grid.cols[i]]?.hue) ?? slotHue(i) : null);
    const Look = PLANNER_LOOKS[look as GridLook] ?? PLANNER_LOOKS.week;
    const lookLayout = tabbed ? renderPage : inlinePage;
    const lookProps: PlannerLookProps = {
        tabbed, renderPage: lookLayout, look, grid, rows, linesIn, someday: someday ? somedayLines : null, modules: pm, width, canEdit, nowMin, dateOf,
        slotHue: colHue, progress, renderLine, renderAdder, laneProps, lists, sendShopping, shopKey: `planner_shop:${inRef}`,
    };
    const editingItem = editing ? allItems.find((it) => it.id === editing) ?? null : null;
    const doneCount = rows.flatMap((r) => grid.cols.flatMap((c) => linesIn(r, c)));
    const countdown = isCountdownLook(look);
    const nextDate = countdown ? top.filter((it) => it.dueAt && !it.done).sort((a, b) => a.dueAt! - b.dueAt!)[0] ?? null : null;
    const heading = countdown
        ? <><b>{nextDate ? nextDate.text : "Milestones"}</b><small>{nextDate ? `next · ${new Date(nextDate.dueAt! * 1000).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}` : `${top.length} ${top.length === 1 ? "date" : "dates"}`}</small></>
        : period === "range"
            ? range ? <><b>{monthDay(rows[0].date!)} – {monthDay(rows[rows.length - 1].date!)}</b><small>{rangeNote(range, todayIso)}</small></>
                : <><b>No dates yet</b><EditorNotice><small>Choose the first and the last day</small></EditorNotice></>
            : collection ? <><b>{toolName}</b><small>{top.length} {top.length === 1 ? "item" : "items"}</small></>
                : grid.rows === "day"
                    ? dated ? <><b>{rows[0].label}</b><small>{rows[0].sub}{rows[0].today ? " · Today" : ""}</small></>
                        : <><b>{now.toLocaleDateString([], { weekday: "long" })}</b><small>{monthDay(now)} · Today</small></>
                    : dated ? <><b>{monthDay(rows[0].date!)} – {monthDay(rows[rows.length - 1].date!)}</b><small>Week {weekNo(rows[0].date!)}{current ? " · this week" : ""}</small></>
                        : <><b>This week</b><small>{monthDay(monday)} – {monthDay(addDays(monday, gridWeekdays(grid).length - 1))}{(opts.features ?? []).includes("routine") ? " · every week" : ""}</small></>;
    const printCurrent = () => {
        const lines = countdown ? top : [...rows.flatMap(r => grid.cols.flatMap(c => linesIn(r, c))).map(it => !current && repeating(it) ? { ...it, done: false } : it), ...somedayLines, ...outside];
        const dates = countdown ? "Dates and milestones" : period === "range" && range ? `${range.start} – ${range.end}` : rows.length ? `${dateOf(rows[0]).toLocaleDateString()}${rows.length > 1 ? ` – ${dateOf(rows[rows.length - 1]).toLocaleDateString()}` : ""}${repeatsForPrint()}` : "Plan";
        printPlan(toolName, dates, lines, opts.fields, it => {
            if (countdown)
                return "Checklist";
            if (it.day === SOMEDAY)
                return look === "meals" ? "Meal ideas" : "Someday";
            const row = rows.find(r => it.day === r.key || it.day === r.weekday || grid.rows === "day");
            const label = row ? dateOf(row).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short", year: "numeric" }) : it.day ?? "Plan";
            return `${label}${grid.cols.length > 1 ? ` · ${it.slot ?? ""}` : ""}`;
        });
    };
    function repeatsForPrint() { return (opts.features ?? []).includes("routine") ? " · Repeating plan" : ""; }
    const [text, setText] = useState(() => plannerText(opts));
    const textKey = JSON.stringify([opts.grid?.cols, opts.sections, opts.wip]);
    const [textFor, setTextFor] = useState(textKey);
    if (textFor !== textKey) {
        setTextFor(textKey);
        setText(plannerText(opts));
    }
    const configure = (patch: Partial<ToolOptions>) => void options.configure(patch, canEdit, () => { notifyList(syncKey, origin.current); refresh(); });
    const renameColumns = (patch: Partial<ToolOptions>) => {
        const renames = slotRenames(grid.cols, text.slots.split(","));
        if (Object.keys(renames).length) {
            const to = new Map(Object.entries(renames).map(([was, now]) => [was.toLowerCase(), now.replace(/\s+/g, " ").trim()]));
            writeVersion.current += 1;
            setItems((xs) => (xs ?? []).map((it) => (it.slot && to.has(it.slot.toLowerCase()) ? { ...it, slot: to.get(it.slot.toLowerCase())! } : it)));
        }
        void options.configure(patch, canEdit, () => { notifyList(syncKey, origin.current); refresh(); }, { renames });
    };
    const clearPast = async () => {
        const monday = isoOf(mondayOf(new Date()));
        const snapshot = allItems;
        const r = await write({ do: "remove", data: { before: monday } }, "Couldn’t clear past weeks. Try again.");
        if (r) {
            const ids = new Set((r.data.ids as string[] | undefined) ?? []);
            const gone = (r.data.items as Item[] | undefined) ?? snapshot.filter(it => ids.has(it.id));
            if (gone.length)
                restoreRemoved(gone, "Cleared past weeks");
            else
                setNote(r.text);
        }
    };
    const settings = <div className="tk-set">
    <PlannerSettings toolId={toolId ?? undefined} o={opts} text={text} setOptions={configure} setText={(k, v) => setText((t) => ({ ...t, [k]: v }))} commit={(k) => {
            const p = plannerTextPatch(k, text, opts);
            if (!p)
                return;
            if (k === "slots")
                renameColumns(p);
            else
                configure(p);
        }} extra={dated && period !== "range" && <section className="todo-module-group"><h4 className="pl-h">Tidy up</h4><div className="pl-group">
        <button type="button" className="pl-row" onClick={() => void clearPast()} disabled={!canEdit || busy}>
          <span className="pl-label">Clear past weeks<small>Removes one-off lines dated before this Monday. Repeating lines stay.</small></span><span className="pl-chevron" aria-hidden="true"/>
        </button></div></section>}/>
    <ToolSaveStatus status={options.status}/>
  </div>;
    const go = (to: typeof page) => { setEditing(null); setAdding(null); setPage(to); };
    const pageIcon = (id: "history" | "stats", name: string) => <button type="button" data-view-control className="tf-tool" data-page-icon={id} aria-pressed={page === id} aria-label={name} title={page === id ? `Close ${name.toLowerCase()}` : name} onClick={() => go(page === id ? "plan" : id)}><WIcon d={CHROME[id]}/></button>;
    const repeats = (opts.features ?? []).includes("routine");
    const daily = grid.rows === "day" || (opts.reset ?? "weekly") === "daily";
    const shownLines = collection ? top : rows.flatMap((r) => grid.cols.flatMap((c) => linesIn(r, c))).filter(it => current || !repeating(it));
    const groupOf = collection && opts.sections?.length ? (it: PlanLine): PlanGroup | null => ({ key: it.section ?? opts.sections![0], name: it.section ?? opts.sections![0], hue: null }) : grid.cols.length > 1 ? (it: PlanLine): PlanGroup | null => {
        const slot = cellOf(it).slot, i = grid.cols.indexOf(slot);
        return i < 0 ? null : { key: slot, name: slot, hue: colHue(i) };
    } : undefined;
    const pageProps = {
        lines: top as PlanLine[], groupOf, daily, repeats, range: statRange, onRange: setStatRange, fixedRange: tabbed || mobileHeader,
        finished: lastStage === null ? undefined : (it: PlanLine) => {
            const stages = opts.sections?.length ? opts.sections : ["To do", "Doing", "Done"];
            return (stages.includes(it.section ?? "") ? it.section : stages[0]) === lastStage;
        },
        groupWord: collection ? "By section" : look === "meals" || look === "dinners" ? "By meal" : look === "day" || look === "timeblock" ? "By part of the day" : look === "routine" ? "By routine" : "By column",
    };
    const nowLabel = collection ? "All plans" : period === "range" ? "This trip" : grid.rows === "day" ? (current ? "Today" : rows[0]?.label ?? "That day")
        : current || !rows[0]?.date ? "This week" : `Week of ${monthDay(rows[0].date)}`;
    const statsPage = countdown ? <PlannerStatsPage {...pageProps} countdown/> : <PlannerStatsPage {...pageProps} now={period === "range" && !range ? null : { label: nowLabel, done: shownLines.filter((it) => it.done).length, total: shownLines.length }} planned={times ? { label: collection ? "Planned" : grid.rows === "day" ? "Planned today" : period === "range" ? "Planned" : "Planned this week", mins: shownLines.reduce((n, it) => n + (it.mins ?? 0), 0) } : null} byDay={!collection && grid.rows === "week" && period !== "range" && look !== "timetable" ? rows.map((r) => {
            const inRow = grid.cols.flatMap((c) => linesIn(r, c));
            return { key: r.key, label: r.sub ? `${r.label} ${r.sub}` : r.label, done: inRow.filter((it) => it.done).length, total: inRow.length, today: r.today };
        }) : null} subjects={look === "timetable" ? [...shownLines.reduce((m, it) => {
                const k = it.text.trim(), was = m.get(k) ?? { name: k, n: 0, mins: 0 };
                return m.set(k, { name: k, n: was.n + 1, mins: was.mins + (it.mins ?? 0) });
            }, new Map<string, {
                name: string;
                n: number;
                mins: number;
            }>()).values()].sort((a, b) => b.mins - a.mins || b.n - a.n) : null}/>;
    function renderPage(content: ReactNode, head?: ReactNode, foot?: ReactNode) {
        return <>
      {tabbed && head && <div className={`pn-fixed-head${page === "plan" ? "" : " pn-tk"}`} data-bar-glass="">{head}</div>}
      <div className="pn-stage">
        <div className={`pn-scroll${page === "plan" ? "" : " pn-tk"}`} data-bar-scroll={tabbed ? "full" : undefined} ref={scroller} key={page === "plan" ? "plan" : page}>
          {!tabbed && head}
          {mobileHeader && page === "plan" && !collection && <div className="pn-head pn-period-summary">
            <div className="pn-title">{heading}</div>
            {pm.has("progress") && doneCount.length > 0 && <span className="pn-total">{doneCount.filter(it => it.done).length} of {doneCount.length} done</span>}
          </div>}
          {content}
          {!tabbed && foot}
          {items && page === "plan" && !collection && !countdown && !(period === "range" && !range) && outside.length > 0 && <section className="pn-someday pn-outside" aria-label="Other dates">
            <h4>Other dates<span>{outside.length}</span></h4>
            <div className="pn-cell" data-has-lines={outside.length > 0 || undefined}>{outside.map((it) => renderLine(it, { tick: "end", sub: new Date(`${cellOf(it).day}T12:00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) }))}</div>
          </section>}
        </div>
        {undoNode && <div className="pn-toast">{undoNode}</div>}
        <span className="list-drag-status" role="status" aria-live="polite" aria-atomic="true">{treeDrag.message}</span>
      </div>
      {tabbed && foot}
    </>;
    }
    const rangeHead = tabbed && !mobileHeader ? <Seg value={statRange} options={PLAN_RANGES} onChange={setStatRange} label="Range"/> : null;
    const plan = collection ? <PlanCollection mobileHeader={mobileHeader} onHeader={setCollectionHeader} tabbed={tabbed} renderPage={lookLayout} editing={!!editingItem} toolId={toolId} lines={top} children={allItems.filter(it => !!it.parentId)} opts={opts} look={look} wedding={wedding} contentPlan={toolPreset === "content" || opts.look === "content"} title={toolName} today={todayIso} width={width} canEdit={canEdit} canConfigure={canConfigure} draft={draft} setDraft={setDraft} renderLine={renderLine} configure={configure} sendRef={collectionInput} onUpdate={updateItem} onRemove={remove} onToggle={tick} onEdit={it => setEditing(it.id)} add={async (text, extra) => (await add(null, "", text, extra)).ok}/>
        : countdown ? <Milestones tabbed={tabbed} renderPage={lookLayout} lines={top} width={width} canEdit={canEdit} today={now} renderLine={renderLine} add={addDated} draft={draft} setDraft={setDraft}/>
            : <Look {...lookProps}/>;
    const dateNavigation = page === "plan" && !collection && !countdown && dated && period !== "range";
    const mobileItems: ToolMoreItem[] = [
        ...(page === "plan" && collection ? collectionHeader?.items ?? [] : []),
        ...(["history", "stats"] as const).map(id => ({ label: id === "history" ? "History" : "Stats", icon: CHROME[id], checked: page === id, onSelect: () => go(page === id ? "plan" : id) })),
        ...(page === "plan" && !collection ? [{ label: "Print this plan", icon: SK.doc, onSelect: printCurrent }] : []),
        ...(dateNavigation ? [
            { label: grid.rows === "day" ? "Previous day" : "Previous week", icon: CHROME.back, onSelect: () => setOffset(o => o - 1) },
            ...(!current ? [{ label: "Today", onSelect: () => setOffset(0) }] : []),
            { label: grid.rows === "day" ? "Next day" : "Next week", icon: CHROME.forward, onSelect: () => setOffset(o => o + 1) }
        ] : []),
        ...(page === "history" || page === "stats" && !countdown ? [{ label: "Range", submenu: PLAN_RANGES.map(r => ({
                    label: r.days === 365 ? "Last year" : `Last ${r.days} days`, checked: statRange === r.id, onSelect: () => setStatRange(r.id),
                })) }] : [])
    ];
    return <ToolFrame kind="planner" toolId={toolId} settings={settings} mobileItems={mobileItems} mobileSearch={page === "plan" && collection ? collectionHeader?.search : undefined} aside={<>{pageIcon("history", "History")}{pageIcon("stats", "Stats")}</>} onBack={page === "plan" ? undefined : () => go("plan")} onHome={page === "plan" ? undefined : () => go("plan")}>
    <div className="pn stu" data-line-editor={!!editingItem && canEdit && page === "plan" || undefined} ref={root} data-bar-root={tabbed ? "" : undefined} data-look={look} data-page={page}>
      {!mobileHeader && page === "plan" && !collection && <div className="pn-head" data-bar-glass="">
        <div className="pn-title">{heading}</div>
        <IconBtn icon={SK.doc} label="Print this plan" onClick={printCurrent}/>
        {pm.has("progress") && doneCount.length > 0 && <span className="pn-total">{doneCount.filter((it) => it.done).length} of {doneCount.length} done</span>}
        {!countdown && dated && period !== "range" && <div className="pn-nav" role="group" aria-label={grid.rows === "day" ? "Day" : "Week"}>
          <button type="button" aria-label={grid.rows === "day" ? "Previous day" : "Previous week"} onClick={() => setOffset((o) => o - 1)}><WIcon d={CHROME.back}/></button>
          {!current && <button type="button" className="pn-todaybtn" onClick={() => setOffset(0)}>Today</button>}
          <button type="button" aria-label={grid.rows === "day" ? "Next day" : "Next week"} onClick={() => setOffset((o) => o + 1)}><WIcon d={CHROME.forward}/></button>
        </div>}
      </div>}
      {!items ? renderPage(<PanelLoader name="this planner" delay/>)
            : page === "history" ? renderPage(<PlannerHistoryPage {...pageProps}/>, rangeHead)
                : page === "stats" ? renderPage(statsPage, countdown ? null : rangeHead)
                    : !collection && !countdown && period === "range" && !range ? renderPage(<RangePrompt canEdit={canConfigure} onSet={(r) => configure({ range: r })}/>)
                        : tabbed ? plan : renderPage(plan)}
      {editingItem && canEdit && page === "plan" && <LineEditor key={editingItem.id} wedding={wedding} it={editingItem} rows={rows} grid={grid} pm={pm} qtyOn={qtyOn} dated={dated} dates={countdown || collection && (opts.features ?? []).includes("due")} collection={collection} fields={opts.fields ?? []} sections={collection && ((opts.features ?? []).includes("sections") || look === "board") ? opts.sections ?? ["To do", "Doing", "Done"] : undefined} priorityOn={(opts.features ?? []).includes("priority")} sendShopping={sendShopping} onCancel={() => setEditing(null)} onRemove={() => void remove(editingItem)} onSave={async (patch) => {
                const r = await update(editingItem, patch);
                if (r)
                    setEditing(null);
            }}/>}
      {note && <p className="pn-note" data-bar-glass="" role="status" onAnimationEnd={() => setNote(null)}>{note}</p>}
    </div>
  </ToolFrame>;
}
const initialOf = (text: string) => text.trim().match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "·";
function LineEditor({ it, rows, grid, pm, qtyOn, dated, dates = false, collection = false, fields: allFields, sections, priorityOn, sendShopping, onSave, onCancel, onRemove, wedding = false }: {
    wedding?: boolean;
    it: Item;
    rows: Row[];
    grid: Grid;
    pm: Set<string>;
    qtyOn: boolean;
    dated: boolean;
    dates?: boolean;
    collection?: boolean;
    fields: FieldDef[];
    sections?: string[];
    priorityOn: boolean;
    sendShopping: (id: string, lines: string[]) => Promise<boolean>;
    onSave: (patch: Record<string, unknown>) => Promise<void>;
    onCancel: () => void;
    onRemove: () => void;
}) {
    const cell = gridCell(grid, dayOfLine(it), it.slot, { dated, someday: pm.has("someday") });
    const [text, setText] = useState(it.text), [day, setDay] = useState(cell.day), [slot, setSlot] = useState(cell.slot);
    const [time, setTime] = useState(it.time ?? ""), [mins, setMins] = useState(it.mins ? String(it.mins) : "");
    const [colour, setColour] = useState(it.colour ?? ""), [place, setPlace] = useState(it.place ?? ""), [who, setWho] = useState(it.who ?? "");
    const [notes, setNotes] = useState(it.notes ?? ""), [qty, setQty] = useState(it.qty ?? "");
    const [busy, setBusy] = useState(false), [detailError, setDetailError] = useState<string | null>(null);
    const saveLock = useRef(false);
    const [section, setSection] = useState(it.section ?? sections?.[0] ?? "");
    const [priority, setPriority] = useState(it.priority ?? 0);
    const part = wedding ? section === "Guest list" ? "guests" : section === "Budget" ? "budget" : "checklist" : null;
    const shows = (what: "date" | "time" | "colour" | "place" | "who" | "qty" | "priority") => part === null || part === "checklist" || (part === "budget" && what === "who");
    const fields = allFields.filter(f => part === null ? true : part === "guests" ? f.id === RSVP || f.id === PARTY
        : part === "budget" ? f.id === PLANNED || f.id === ACTUAL : f.id !== RSVP && f.id !== PARTY && f.id !== PLANNED && f.id !== ACTUAL);
    const [custom, setCustom] = useState(() => Object.fromEntries(allFields.map(f => [f.id, fieldDraft(f, it.f?.[f.id])])));
    const [due, setDue] = useState(it.dueAt ? toYmd(new Date(it.dueAt * 1000)) : "");
    const [lists, setLists] = useState<ToolSummary[]>([]);
    const [sendTo, setSendTo] = useState(""), [sent, setSent] = useState<string | null>(null);
    useEffect(() => subscribeTools((s) => setLists(s.tools.filter((t) => t.kind === "todo"))), []);
    const weekdays = grid.rows === "day" ? ["Today"] : gridWeekdays(grid);
    const customProblems = Object.fromEntries(fields.map(def => {
        try {
            parseField(def, custom[def.id] ?? "");
            return [def.id, false];
        }
        catch (e) {
            return [def.id, e instanceof Error ? `${def.name}: ${e.message}` : `Check ${def.name}.`];
        }
    }));
    const check = useFieldErrors<string>({ ...customProblems, text: !text.trim() && "Enter the line’s text.", mins: mins && (!Number.isInteger(Number(mins)) || Number(mins) < 1 || Number(mins) > 1440) ? "Use a length from 1 to 1440 minutes." : false });
    const sendCheck = useFieldErrors({ list: !sendTo && "Choose a list to send them to." });
    const save = async () => {
        if (saveLock.current || check.stop())
            return;
        const t = text.replace(/\s+/g, " ").trim();
        if (!t)
            return;
        const patch: Record<string, unknown> = {};
        if (t !== it.text)
            patch.text = t;
        if (dates) {
            const was = it.dueAt ? toYmd(new Date(it.dueAt * 1000)) : "";
            if (due !== was)
                patch.at = due ? Math.floor(new Date(`${due}T23:59:00`).getTime() / 1000) : null;
        }
        else if (!collection && (day !== cell.day || slot !== cell.slot)) {
            patch.day = day;
            patch.slot = slot;
        }
        if (sections && section !== (it.section ?? sections[0]))
            patch.section = section;
        if (priorityOn && priority !== (it.priority ?? 0))
            patch.priority = priority || null;
        const values: Record<string, unknown> = {};
        try {
            for (const def of allFields)
                if (custom[def.id] !== fieldDraft(def, it.f?.[def.id])) {
                    if (!fields.includes(def)) {
                        try {
                            values[def.id] = parseField(def, custom[def.id] ?? "");
                        }
                        catch { }
                        continue;
                    }
                    values[def.id] = parseField(def, custom[def.id] ?? "");
                }
        }
        catch (e) {
            setDetailError(e instanceof Error ? e.message : "Check the custom fields.");
            return;
        }
        if (Object.keys(values).length)
            patch.f = values;
        setDetailError(null);
        if (pm.has("time")) {
            if (time !== (it.time ?? ""))
                patch.time = time || null;
            const m = mins.trim() ? Math.round(Number(mins)) : null;
            if (m !== (it.mins ?? null))
                patch.mins = m && m > 0 && m <= 1440 ? m : null;
        }
        if (pm.has("colour") && colour !== (it.colour ?? ""))
            patch.colour = colour || null;
        if (pm.has("place")) {
            if (place !== (it.place ?? ""))
                patch.place = place || null;
            if (who !== (it.who ?? ""))
                patch.who = who || null;
        }
        if (pm.has("notes") && notes !== (it.notes ?? ""))
            patch.notes = notes;
        if (qtyOn && qty !== (it.qty ?? ""))
            patch.qty = qty || null;
        if (!Object.keys(patch).length) {
            onCancel();
            return;
        }
        saveLock.current = true;
        setBusy(true);
        try {
            await onSave(patch);
        }
        finally {
            saveLock.current = false;
            setBusy(false);
        }
    };
    const send = async () => {
        const target = lists.find((l) => l.id === sendTo);
        if (!target || saveLock.current)
            return;
        const lines = (notes.trim() ? notes.split("\n") : [text]).map((l) => l.replace(/^[-•*\s]+/, "").trim()).filter(Boolean).slice(0, 50);
        if (!lines.length) {
            setSent("Add an ingredient or a meal name first.");
            return;
        }
        saveLock.current = true;
        setBusy(true);
        try {
            const ok = await sendShopping(target.id, lines);
            setSent(ok ? `Added ${lines.length} to ${target.name}.` : "Couldn’t add them. Try again.");
        }
        finally {
            saveLock.current = false;
            setBusy(false);
        }
    };
    return <KeyboardAwareComposer dock="bottom" className="pn-editor" data-bar-glass="" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} aria-label="Edit line" onKeyDown={(e) => {
            if (e.key === "Escape" && !e.defaultPrevented) {
                e.preventDefault();
                e.stopPropagation();
                if (!busy)
                    onCancel();
            }
        }}>
    <input className="pn-edtext" aria-label="Line" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} autoFocus {...check.field("text")}/>
    {check.message("text")}
    {dates ? shows("date") && <div className="pn-edrow"><div className="pn-edfield"><span>Date</span>
      <DatePicker value={due} onChange={setDue} label="Date" placeholder="No date" className="pn-timepick"/></div></div>
            : !collection && <div className="pn-edrow">
      <label>Day<span className="ws-select"><select value={day} onChange={(e) => setDay(e.target.value)}>
        {dated && grid.rows === "week" && <optgroup label="This week">{rows.map((r) => <option key={r.key} value={r.key}>{r.label} {r.sub}</option>)}</optgroup>}
        {dated && grid.rows === "day" && <option value={rows[0].key}>{rows[0].label} {rows[0].sub} only</option>}
        <optgroup label={dated ? "Repeats" : "Day"}>{weekdays.map((w) => <option key={w} value={w}>{w === "Today" ? (dated ? "Every day" : "Today") : dated ? `Every ${w}` : w}</option>)}</optgroup>
        {pm.has("someday") && <option value={SOMEDAY}>Someday</option>}
        {isIsoDay(cell.day) && !rows.some((r) => r.key === cell.day) && <option value={cell.day}>{new Date(`${cell.day}T12:00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}</option>}
      </select><WIcon d={CHROME.chevron}/></span></label>
      {grid.cols.length > 1 && <label>Slot<span className="ws-select"><select value={slot} onChange={(e) => setSlot(e.target.value)}>{grid.cols.map((c) => <option key={c}>{c}</option>)}</select><WIcon d={CHROME.chevron}/></span></label>}
    </div>}
    {sections && <label className="pn-edfull">Section<span className="ws-select"><select value={section} onChange={e => setSection(e.target.value)}>{sections.map(s => <option key={s}>{s}</option>)}</select><WIcon d={CHROME.chevron}/></span></label>}
    {priorityOn && shows("priority") && <label className="pn-edfull">Priority<span className="ws-select"><select value={priority} onChange={e => setPriority(Number(e.target.value))}><option value={0}>None</option><option value={3}>High</option><option value={2}>Medium</option><option value={1}>Low</option></select><WIcon d={CHROME.chevron}/></span></label>}
    {pm.has("time") && shows("time") && <div className="pn-edrow">
      
      <div className="pn-edfield"><span>Time</span><TimePicker value={time} onChange={setTime} label="Time" placeholder="No time" clearable presets={["09:00", "12:00", "15:00", "18:00"]} className="pn-timepick"/></div>
      <label>Length<span className="pn-mins"><input inputMode="numeric" aria-label="Length in minutes" {...check.field("mins")} value={mins} placeholder="–" onChange={(e) => setMins(e.target.value.replace(/[^\d]/g, "").slice(0, 4))}/>min</span></label>
    </div>}
    {check.message("mins")}
    {pm.has("colour") && shows("colour") && <div className="pn-swatches" role="radiogroup" aria-label="Color">
      <button type="button" role="radio" aria-checked={!colour} className={`pn-sw none${!colour ? " on" : ""}`} aria-label="No color" onClick={() => setColour("")}/>
      {TOOL_HUES.map((h) => <button key={h.id} type="button" role="radio" aria-checked={colour === h.id} aria-label={h.name} className={`pn-sw${colour === h.id ? " on" : ""}`} style={hueStyle(h.hex)} onClick={() => setColour(h.id)}/>)}
    </div>}
    {pm.has("place") && (shows("place") || shows("who")) && <div className="pn-edrow">
      {shows("place") && <label>Place<input value={place} maxLength={40} placeholder="e.g. Room 12" onChange={(e) => setPlace(e.target.value)}/></label>}
      <label>Who<input value={who} maxLength={40} placeholder="e.g. Ms Patel" onChange={(e) => setWho(e.target.value)}/></label>
    </div>}
    {qtyOn && shows("qty") && <label className="pn-edfull">Amount<input value={qty} maxLength={20} placeholder="e.g. 2 servings" onChange={(e) => setQty(e.target.value)}/></label>}
    {pm.has("notes") && <label className="pn-edfull">Notes<textarea rows={3} value={notes} maxLength={6000} placeholder={pm.has("grocery") ? "One ingredient per line" : "Details, a link…"} onChange={(e) => setNotes(e.target.value)}/></label>}
    {fields.map(def => <div className="pn-customfield" key={def.id}><PlanField def={def} check={check} value={custom[def.id] ?? ""} onChange={value => { setCustom(c => ({ ...c, [def.id]: value })); setDetailError(null); }}/>{check.message(def.id)}</div>)}
    {detailError && <p className="pq-error" role="alert">{detailError}</p>}
    {pm.has("grocery") && <div className="pn-send">
      <span className="ws-select"><select aria-label="Shopping list" value={sendTo} onChange={(e) => { setSendTo(e.target.value); setSent(null); }} {...sendCheck.field("list")}>
        <option value="">Send ingredients to…</option>
        {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select><WIcon d={CHROME.chevron}/></span>
      <button type="button" disabled={busy} onClick={() => {
                if (!sendCheck.stop())
                    void send();
            }}>Send</button>
      {sendCheck.message("list")}
      {sent && <small role="status">{sent}</small>}
      {!lists.length && <small>Add a Grocery app to this Space first.</small>}
    </div>}
    <div className="pn-edfoot stu-row-buttons-split">
      <ButtonRow><button type="button" className="pn-del" disabled={busy} onClick={onRemove}>Delete</button></ButtonRow>
      <ButtonRow align="end">
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="submit" className="pn-save" disabled={busy} {...keepKeyboard}><BusyLabel busy={busy} label="Save" busyLabel="Saving…"/></button>
      </ButtonRow>
    </div>
  </KeyboardAwareComposer>;
}

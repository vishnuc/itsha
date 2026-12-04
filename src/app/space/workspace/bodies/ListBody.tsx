"use client";
import { visibleInterval } from "../visible-work.ts";
import { inputImageFile, inputSent, inputQueued, inputRefused, useUniversalReceiver } from "../universal-input.tsx";
import { cachedList, rememberList, queueListAdd, subscribeListQueue, takeListRejection } from "../list-add-queue.ts";
import { me as listAccount } from "../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { flushSync } from "react-dom";
import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useId, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import TaskFields from "./TaskFields.tsx";
import TodoRowMenu, { type TodoMoveAction } from "./TodoRowMenu.tsx";
import { isPublicView } from "../public/public-mode.ts";
import { useTabbedScrollUnder } from "../compose-foot.ts";
import { EditorNotice } from "./EditorNotice.tsx";
import TodoPriority, { FLAG } from "./TodoPriority.tsx";
import TodoModules from "../TodoModules.tsx";
import { LIST_NOUNS, articleOf, inListWords, taskDone, type TaskDetails } from "../todo-details.ts";
import { WIcon } from "../WIcon.tsx";
import { QTY_MAX, TEXT_MAX, everyWeekday, parseWhen, type Item, type Kind } from "../items.ts";
import { baseKey, toolOf } from "../modules.ts";
import { BOARD_SECTIONS, CUSTOM_PRESET, DEFAULT_GRID, LEGACY_KEYS, LIST_FEATURES, LIST_VIEWS, PRIORITIES, WEEKDAYS, todoViews, cleanOptions, gridCell, hasFeature, instanceOf, legacyRef, reminderRepeatForPreset, type Grid, type ListView, type ToolOptions } from "../tools.ts";
import { listKey, notifyList, subscribeList } from "../list-sync.ts";
import { ToolFrame } from "./ToolFrame.tsx";
import { useUndo } from "./undo.tsx";
import { isReminderRepeat, listSection, restoreListJob } from "../list-data.ts";
import { useWidget, focusToolForDrag } from "../widget-context.tsx";
import { isOffline, loadTrouble, saveTrouble, useMessageCard, useTrouble } from "../tool-alert.tsx";
import { noteRefusal } from "../plan-refusal.ts";
import { isSharedSpace, spaceAccess, whoIs } from "../space-access.ts";
import { csvText, csvTime, downloadText, matchingItemIds } from "../tool-experience.ts";
import ToolSearch from "./ToolSearch.tsx";
import { ToolHeaderSearch, type ToolMoreItem } from "./ToolMoreMenu.tsx";
import ReminderNotice from "./ReminderNotice.tsx";
import { DatePicker, toYmd } from "../DatePicker.tsx";
import { DateTimeField } from "../DateTimeField.tsx";
import { knownTools, noteLayout } from "../tools-store.ts";
import TodoCalendar from "./TodoCalendar.tsx";
import { formatDate } from "../date-format.ts";
import { positionTreeCopy, useTreeDrag, type TreeDestination } from "./useTreeDrag.ts";
import { touchHeld, useSwipeSurfaces } from "../swipe-touch.ts";
import { placementKey, stepLaneKey, type TreeDrop, type TreePlacement } from "../tree-drag.ts";
import { TODO_MAX_DEPTH, todoParentError, todoRoot, todoSubtree } from "../todo-tree.ts";
import { todoTransferFamily } from "../todo-transfer.ts";
import { defaultDueDay, playDoneSound, useTodoPrefs } from "../todo-prefs.ts";
import { CHROME } from "../icons.ts";
import type { PlanRange } from "./planner/pages.tsx";
import "./lists.css";
import PanelLoader from "../PanelLoader.tsx";
import { widgetLabel } from "../tool-names.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { useFieldErrors } from "../field-errors.tsx";
import { ToolComposer as KeyboardAwareComposer, ToolComposerOptions } from "./ToolComposer.tsx";
import ListImages, { uploadListPicture, type ListImagesHandle } from "./ListImages.tsx";
import { LIST_IMAGES_MAX } from "../list-images.ts";
import { local_d7f218a16987 } from "../../../../local/adapters/unit_1e9fb32da62d9976.ts";
import { isGuest, openGate } from "../../../../local/adapters/unit_ea991d43e61385a6.ts";
import { copyListText } from "../list-copy.ts";
import { once, revealSoon } from "./reveal.ts";
import BusyLabel from "../BusyLabel.tsx";
import { ButtonRow, Btn, IconBtn, Progress, Notice, Modes, SK, SkIcon } from "./studio/Studio.tsx";
import { useTodoBulk } from "./todo-bulk.ts";
import { dragAct } from "./tools-api.ts";
import { useLocalDraft } from "../draft-store.ts";
import { currentNamespace } from "../persist.ts";
const ListPlannerPages = lazy(() => import("./planner/list-pages.tsx"));
type Filter = "all" | "active" | "done" | "today" | "upcoming" | "overdue" | "blocked";
const FILTERS: {
    key: Filter;
    name: string;
}[] = [
    { key: "all", name: "All" },
    { key: "active", name: "Active" },
    { key: "done", name: "Done" }
];
type Copy = {
    placeholder: string;
    empty: string;
    hint: string;
    label: string;
    left: (open: number, total: number) => string;
    noun?: readonly [
        string,
        string
    ];
};
const COPY_REMINDER: Copy = { placeholder: "Remind me to…", empty: "Nothing to remind you about.",
    hint: "Type it below with a time — “stretch tomorrow at 9am”.", left: (n) => `${n} upcoming`, label: "New reminder", noun: ["reminder", "reminders"] };
const COPY_CHECKLIST: Copy = { placeholder: "Add an item…", empty: "Your checklist is empty.",
    hint: "Add what you need; the bar fills as you tick.", left: (n, t) => `${t - n} of ${t} done`, label: "New item", noun: LIST_NOUNS.packing };
const COPY_GROCERY: Copy = { placeholder: "Add an item…", empty: "Nothing to buy.",
    hint: "Add an item and a quantity beside it.", left: (n) => `${n} to buy`, label: "New item", noun: LIST_NOUNS.grocery };
const COPY_TASKS: Copy = { placeholder: "Add a task…", empty: "Nothing to do.",
    hint: "Add the first one below.", left: (n) => `${n} left`, label: "New task" };
const COPY_THEMED: Record<string, Copy> = {
    grocery: COPY_GROCERY,
    packing: COPY_CHECKLIST,
    assignments: { placeholder: "Add an assignment…", empty: "Nothing due.",
        hint: "Type the date with it — “essay draft friday at 3pm”.", left: (n) => `${n} due`, label: "New assignment", noun: LIST_NOUNS.assignments },
    project: { placeholder: "Add a card…", empty: "No cards yet.",
        hint: "Pick a column below, then add a card to it.", left: (n) => `${n} open`, label: "New card", noun: LIST_NOUNS.project },
    chores: { placeholder: "Add a chore…", empty: "No chores yet.",
        hint: "Add a recurring chore. Open its details to choose the schedule.", left: (n) => `${n} left`, label: "New chore", noun: LIST_NOUNS.chores },
};
const wornPreset = (t: {
    preset?: string;
    options?: ToolOptions;
}) => (t.preset === CUSTOM_PRESET && t.options?.basedOn) || t.preset || "";
function copyFor(o: ToolOptions, preset?: string): Copy {
    const themed = preset ? COPY_THEMED[preset] : undefined;
    if (themed)
        return themed;
    return { ...COPY_TASKS,
        hint: hasFeature(o, "due") ? "Type the date with it — “call the physio friday at 3pm”."
            : hasFeature(o, "qty") ? "Add a task; an amount can sit beside it."
                : hasFeature(o, "sections") ? "Pick a section, then add a task to it."
                    : COPY_TASKS.hint,
        left: hasFeature(o, "progress") ? (n, t) => `${t - n} of ${t} done` : COPY_TASKS.left };
}
const ICON_PLUS = "M12 5v14M5 12h14";
const FOLD_MS = 200;
const ICON_EDIT = "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z";
const REPEAT_ICON = "M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3";
const VIEW_CHOICES: {
    id: ListView;
    name: string;
    icon: string;
}[] = [
    { id: "list", name: "List", icon: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" },
    { id: "board", name: "Board", icon: "M4 5h4v14H4zM10 5h4v10h-4zM16 5h4v7h-4z" },
    { id: "calendar", name: "Calendar", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" },
    { id: "grid", name: "Grid", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" }
];
function radioKeys(event: ReactKeyboardEvent<HTMLElement>) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key))
        return;
    const target = event.target as HTMLElement, group = target.closest('[role="radiogroup"]');
    if (!target.matches('[role="radio"]') || !group)
        return;
    const buttons = [...group.querySelectorAll<HTMLButtonElement>('button[role="radio"]:not(:disabled)')];
    const index = buttons.indexOf(target as HTMLButtonElement);
    if (index < 0 || !buttons.length)
        return;
    event.preventDefault();
    event.stopPropagation();
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus({ preventScroll: true });
    buttons[next].click();
}
type Reply = {
    status: "done" | "choose" | "error";
    text: string;
    data: Record<string, unknown>;
};
async function act(body: Record<string, unknown>, signal?: AbortSignal, onError?: (message: string) => void): Promise<Reply | null> {
    try {
        let res: Response;
        for (let attempt = 0;; attempt++) {
            res = await fetch("/api/v1/do", {
                method: "POST",
                headers: { "content-type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(body),
                signal,
            });
            if (res.status !== 429 || attempt >= 2 || signal?.aborted)
                break;
            await new Promise(resolve => setTimeout(resolve, 900 * (attempt + 1)));
        }
        const r = (await res.json()) as Reply;
        if (res.status === 402)
            noteRefusal(r.text);
        if (!res.ok || r.status !== "done") {
            if (r.text)
                onError?.(r.text);
            return null;
        }
        return r && r.status === "done" ? r : null;
    }
    catch {
        return null;
    }
}
async function sendTodoTransfer(body: Record<string, unknown>): Promise<{
    done: boolean;
    uncertain: boolean;
    error?: string;
}> {
    let uncertain = false;
    for (let attempt = 0; attempt < 8; attempt++) {
        try {
            const response = await fetch('/api/v1/do', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
            const result = await response.json();
            if (response.ok && result.status === 'done')
                return { done: true, uncertain: false };
            if (result.data?.code === 'local_storage' || response.status < 500 || result.status === 'error' && !result.pending && !result.data?.pending)
                return { done: false, uncertain: false, error: result.text ?? result.error ?? 'Could not move this task. Refresh and try again.' };
            uncertain = true;
        }
        catch {
            uncertain = true;
        }
        await new Promise(resolve => setTimeout(resolve, Math.min(3000, 500 * (attempt + 1))));
    }
    return { done: false, uncertain, error: 'Could not confirm the move. Both lists are being refreshed before you try again.' };
}
function taskAsNote(rows: readonly Item[], root: Item): string {
    const lines = [root.text];
    const walk = (parent: string, depth: number) => {
        for (const row of rows)
            if (row.parentId === parent) {
                lines.push(`${"  ".repeat(depth)}- [${row.done ? "x" : " "}] ${row.text}`);
                walk(row.id, depth + 1);
            }
    };
    walk(root.id, 0);
    return lines.join("\n");
}
function fmtDue(ts: number, withTime: boolean): string {
    const d = new Date(ts * 1000);
    const time = formatDate(d, { hour: "numeric", minute: "2-digit" });
    const day = new Date(d);
    day.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((day.getTime() - today.getTime()) / 86400000);
    const word = diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : diff === -1 ? "Yesterday"
        : formatDate(d, { weekday: "short", day: "numeric", month: "short" });
    return withTime ? `${word} · ${time}` : word;
}
const toLocalInput = (ts: number) => {
    const d = new Date(ts * 1000);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (v: string): number | null => {
    if (!v)
        return null;
    const ms = new Date(v).getTime();
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
};
const fromDateInput = (v: string): number | null => {
    if (!v)
        return null;
    const ms = new Date(`${v}T23:59:00`).getTime();
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
};
function periodStart(reset: "daily" | "weekly" | "monthly", nowS: number): number {
    const d = new Date(nowS * 1000);
    d.setHours(0, 0, 0, 0);
    if (reset === "weekly")
        d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    if (reset === "monthly")
        d.setDate(1);
    return Math.floor(d.getTime() / 1000);
}
function Setup({ opts, view, onChange, todo, noun = ["task", "tasks"] }: {
    opts: ToolOptions;
    view: ListView;
    todo?: boolean;
    noun?: readonly [
        string,
        string
    ];
    onChange: (d: Record<string, unknown>) => Promise<boolean>;
}) {
    const on = opts.features ?? [];
    const [saving, setSaving] = useState(false), [message, setMessage] = useState(''), [failed, setFailed] = useState(false);
    const sequence = useRef(0);
    const change = async (patch: Record<string, unknown>) => {
        const request = ++sequence.current;
        setSaving(true);
        setFailed(false);
        setMessage('Saving changes…');
        try {
            const ok = await onChange(patch);
            if (request === sequence.current) {
                setFailed(!ok);
                setMessage(ok ? 'Changes saved' : 'Could not save. Try again.');
            }
        }
        catch {
            if (request === sequence.current) {
                setFailed(true);
                setMessage('Could not save. Try again.');
            }
        }
        finally {
            if (request === sequence.current)
                setSaving(false);
        }
    };
    const labels = { list: 'List', grid: 'Grid', board: 'Board', calendar: 'Calendar' };
    const layoutIcons = { list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', board: 'M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v13h-4z', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2' };
    return <div className="to-list-options stu" onKeyDown={radioKeys}>
    {message && <p className={`to-save-status${failed ? ' failed' : ''}`} role={failed ? 'alert' : 'status'}>{message}</p>}
    <fieldset className="to-fields" aria-busy={saving}>
      <section className="to-section">
        <div className="to-section-title"><h3>Layout</h3><span>{labels[view]}</span></div>
        <Modes label="List layout" value={view} options={(todo ? todoViews(view) : LIST_VIEWS).map(value => ({ value, label: labels[value], icon: layoutIcons[value] }))} disabled={saving} onChange={next => void change({ listView: next, ...(next === 'board' && !opts.sections?.length ? { sections: BOARD_SECTIONS } : {}) })}/>

      </section>
      <section className="to-section">
        <div className="to-section-title"><h3>Modules</h3><span>{on.length} enabled</span></div>
        {todo ? <TodoModules variant="rows" features={on} noun={noun} onChange={features => void change({ features })}/> : <div className="to-modules">{LIST_FEATURES.filter(f => ["qty", "due", "sections", "progress", "routine", "priority"].includes(f.id)).map(f => <label key={f.id} className="to-module"><WIcon d={f.icon}/><span><strong>{f.name}</strong><small>{f.hint}</small></span><input className="to-switch" type="checkbox" role="switch" aria-label={f.name} checked={on.includes(f.id)} onChange={() => void change({ features: on.includes(f.id) ? on.filter(x => x !== f.id) : [...on, f.id] })}/></label>)}</div>}
      </section>
      {on.includes('routine') && <section className="to-section"><div className="to-section-title"><h3>Repeat schedule</h3></div><p className="to-hint">{todo ? inListWords("Default for new tasks. Change individual schedules in task details.", noun) : "Completed items reset at the start of each period."}</p><div className="to-segments" role="group" aria-label="Repeat schedule">{(todo ? ['daily', 'weekly'] as const : ['daily', 'weekly', 'monthly'] as const).map(r => <button key={r} type="button" aria-pressed={(opts.reset ?? 'daily') === r} onClick={() => void change({ reset: r })}>{r === 'daily' ? 'Every day' : r === 'monthly' ? 'Every month' : 'Every week'}</button>)}</div></section>}
      {(view === 'board' || on.includes('sections')) && <section className="to-section"><div className="to-section-title"><h3>Sections</h3></div>
        <label className="to-field"><span>Column names</span><input key={JSON.stringify(opts.sections)} className="tw-input" defaultValue={(opts.sections ?? BOARD_SECTIONS).join(', ')} aria-label="Column names" onBlur={e => {
                const xs = e.target.value.split(',').map(x => x.trim()).filter(Boolean);
                if (xs.length && JSON.stringify(xs) !== JSON.stringify(opts.sections ?? BOARD_SECTIONS))
                    void change({ sections: xs });
            }}/><small>Separate each name with a comma.</small></label>
        <label className="to-field"><span>Cards per column</span><input key={opts.wip ?? 0} className="tw-input" type="number" min="0" step="1" defaultValue={opts.wip || ''} placeholder="No limit" onBlur={e => {
                const n = Number(e.target.value);
                const wip = Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
                if (wip !== (opts.wip ?? 0))
                    void change({ wip });
            }}/><small>Leave empty for unlimited cards.</small></label>
      </section>}
      {view === 'grid' && <section className="to-section"><div className="to-section-title"><h3>Grid settings</h3></div><div className="to-segments" role="group" aria-label="Grid rows">{(['week', 'day'] as const).map(r => <button key={r} type="button" aria-pressed={(opts.grid?.rows ?? 'week') === r} onClick={() => void change({ grid: { rows: r, cols: opts.grid?.cols ?? DEFAULT_GRID.cols } })}>{r === 'week' ? 'The week' : 'One day'}</button>)}</div><label className="to-field"><span>Slots</span><input key={JSON.stringify(opts.grid?.cols)} className="tw-input" defaultValue={(opts.grid?.cols ?? DEFAULT_GRID.cols).join(', ')} onBlur={e => {
                const xs = e.target.value.split(',').map(x => x.trim()).filter(Boolean);
                if (xs.length && JSON.stringify(xs) !== JSON.stringify(opts.grid?.cols ?? DEFAULT_GRID.cols))
                    void change({ grid: { rows: opts.grid?.rows ?? 'week', cols: xs } });
            }}/><small>Separate each slot with a comma.</small></label></section>}
    </fieldset>
  </div>;
}
export default function ListBody({ kind, wkey }: {
    kind: Kind;
    wkey: string;
}) {
    const toolId = instanceOf(wkey);
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const canEdit = widget?.canEdit ?? true;
    const canConfigure = canEdit && spaceAccess().access === "owner";
    const local_3e860f41a5ea = isSharedSpace();
    const ownerId = spaceAccess().ownerId;
    const isRem = kind === "reminder";
    const base = baseKey(wkey);
    const apiKind = LEGACY_KEYS[base]?.kind ?? (isRem ? "reminder" : "todo");
    const inRef = toolOf(wkey) ?? legacyRef(base);
    const draftPrefix = `${currentNamespace()}list_input_${JSON.stringify([apiKind, widget?.id ?? wkey, inRef])}`;
    const [firstCopy] = useState(() => {
        const account = listAccount(), cached = !isGuest() && account && inRef ? cachedList(account, apiKind, inRef) : null;
        const tool = cached?.tool as {
            id?: string;
            name?: string;
            options?: ToolOptions;
            preset?: string;
        } | undefined;
        return cached ? { items: cached.items as Item[], tool: tool?.id ? { id: tool.id, name: tool.name ?? "", options: tool.options, preset: tool.preset } : null } : null;
    });
    const [loadedTool, setLoadedTool] = useState<{
        id: string;
        name: string;
    } | null>(() => firstCopy?.tool ? { id: firstCopy.tool.id, name: firstCopy.tool.name } : null);
    const [transferPrompt, setTransferPrompt] = useState<{
        names: string[];
        destination: string;
    } | null>(null);
    const transferDecision = useRef<((accept: boolean) => void) | null>(null);
    useEffect(() => () => { transferDecision.current?.(false); }, []);
    const [opts, setOpts] = useState<ToolOptions>(() => firstCopy?.tool?.options ?? { features: kind === "grocery" ? ["qty"] : [] });
    const optionsRef = useRef(opts);
    optionsRef.current = opts;
    const settingsQueue = useRef<Promise<unknown>>(Promise.resolve());
    const settingsVersion = useRef(0);
    const qtyOn = !isRem && hasFeature(opts, "qty");
    const dueOn = isRem || hasFeature(opts, "due") || opts.listView === "calendar";
    const progressOn = !isRem && hasFeature(opts, "progress");
    const view: ListView = isRem ? "list" : ((opts.listView as ListView) ?? "list");
    const [viewPending, setViewPending] = useState<ListView | null>(null);
    const shownView = viewPending ?? view;
    if (viewPending && viewPending === view)
        setViewPending(null);
    const grid: Grid | null = view === "grid" ? (opts.grid ?? DEFAULT_GRID) : null;
    const gridRows = useMemo(() => grid ? (grid.rows === "week" ? WEEKDAYS : ["Today"]) : null, [grid]);
    const todayRow = grid?.rows === "day" ? "Today" : WEEKDAYS[(new Date().getDay() + 6) % 7];
    const sections = useMemo(() => !isRem && (hasFeature(opts, "sections") || view === "board")
        ? (opts.sections?.length ? opts.sections : ["To do", "Doing", "Done"]) : null, [isRem, opts, view]);
    const prioOn = !isRem && hasFeature(opts, "priority");
    const imagesOn = apiKind === "todo" && hasFeature(opts, "images");
    const stepsOn = hasFeature(opts, "subtasks");
    const [copyStatus, setCopyStatus] = useState("");
    useEffect(() => {
        if (!copyStatus)
            return;
        const timer = setTimeout(() => setCopyStatus(""), 2200);
        return () => clearTimeout(timer);
    }, [copyStatus]);
    const [attaching, setAttaching] = useState<string | null>(null);
    const attachImages = (id: string) => {
        if (isGuest()) {
            openGate("signup", "pictures");
            return;
        }
        const opening = attaching !== id;
        setAttaching(opening ? id : null);
        if (opening)
            revealSoon(() => {
                const line = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-list-row]") ?? []).find(el => el.dataset.id === id);
                return line?.querySelector<HTMLElement>(":scope > .list-images") ?? line?.querySelector<HTMLElement>(".list-images");
            }, { light: false });
    };
    const composeImages = useRef<ListImagesHandle>(null);
    const composeFile = useRef<HTMLInputElement>(null);
    const [imagesBusy, setImagesBusy] = useState(false);
    const consent = local_d7f218a16987();
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [page, setPage] = useState<"main" | "history" | "stats">("main");
    const [planRange, setPlanRange] = useState<PlanRange>("30d");
    const searchToggle = useRef<HTMLButtonElement>(null);
    const searchId = useId();
    const [sortPick, setTaskSort] = useState<"manual" | "due" | "priority">("manual");
    const taskSort = mobileHeader && (sortPick === "due" && !dueOn || sortPick === "priority" && !prioOn) ? "manual" : sortPick;
    const todo = apiKind === "todo";
    const todoPrefs = useTodoPrefs();
    const reorderOn = todo ? taskSort === "manual" || view === "calendar" : !dueOn && !query.trim();
    const wip = view === "board" ? (opts.wip ?? 0) : 0;
    const reset = !isRem && hasFeature(opts, "routine") ? (opts.reset ?? "daily") : null;
    const [items, setItems] = useState<Item[] | null>(() => firstCopy ? [...firstCopy.items] : null);
    const currentItems = useRef(items);
    currentItems.current = items;
    const [selecting, setSelecting] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(() => new Set());
    const [bulkBusy, setBulkBusy] = useState(false);
    const bulkLock = useRef(false);
    const [bulkMessage, setBulkMessage] = useState("");
    const [completedOpen, setCompletedOpen] = useState<ReadonlySet<string>>(() => new Set());
    const completedId = useId();
    const [bulkSection, setBulkSection] = useState("");
    const [bulkDate, setBulkDate] = useState("");
    const [tagFilter, setTagFilter] = useState("");
    const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
    const [filter, setFilter] = useState<Filter>("all");
    const textDraft = useLocalDraft(`${draftPrefix}:text`, "", value => typeof value === "string" ? value : null);
    const draft = textDraft.value, setDraft = textDraft.change;
    const imageDraft = useLocalDraft<string[]>(`${draftPrefix}:images`, [], value => Array.isArray(value) && value.every(image => typeof image === "string") ? value : null);
    const draftImages = imageDraft.value, setDraftImages = imageDraft.change;
    type RefusedDraft = {
        id: string;
        text: string;
        qty: string;
        images: string[];
    };
    const [refusedDrafts, setRefusedDrafts] = useState<RefusedDraft[]>([]);
    const refusedJobs = useRef(new Map<string, Parameters<typeof takeListRejection>[0]>());
    const recoverDraft = useCallback((value: RefusedDraft) => {
        setRefusedDrafts(old => old.some(row => row.id === value.id) ? old : [...old, value]);
    }, []);
    const queueDraft = useRef(draft);
    queueDraft.current = draft;
    const addInput = useRef<HTMLInputElement>(null);
    const qtyDraft = useLocalDraft(`${draftPrefix}:qty`, "", value => typeof value === "string" ? value : null);
    const qty = qtyDraft.value, setQty = qtyDraft.change;
    const sectionDraft = useLocalDraft<string | null>(`${draftPrefix}:section`, null, value => typeof value === "string" ? value : null);
    const section = sectionDraft.value, setSection = sectionDraft.change;
    const [cell, setCell] = useState<{
        day: string;
        slot: string;
    } | null>(null);
    const [under, setUnder] = useState<string | null>(null);
    const [reminderPreset, setReminderPreset] = useState(() => (firstCopy?.tool && wornPreset(firstCopy.tool)) || "reminders");
    const pilotList = todo && !isPublicView();
    const [repeatOverride, setRepeat] = useState<string | null>(null);
    const repeat = repeatOverride ?? reminderRepeatForPreset(reminderPreset);
    const copy = isRem ? COPY_REMINDER : copyFor(opts, reminderPreset);
    const noun = copy.noun ?? ["task", "tasks"];
    const [editingId, showEditor] = useState<string | null>(null);
    const [retryEdit, setRetryEdit] = useState<Item | null>(null);
    const setEditingId = useCallback((id: string | null) => { setRetryEdit(null); showEditor(id); }, []);
    const openTask = useCallback((id: string) => { flushSync(() => setEditingId(id)); }, [setEditingId]);
    const priorityDraft = useLocalDraft<number | null>(`${draftPrefix}:priority`, null, value => typeof value === "number" && Number.isFinite(value) ? value : null);
    const prio0 = priorityDraft.value, setPrio0 = priorityDraft.change;
    const [composeOpen, setComposeOpen] = useState(false);
    const [folding, setFolding] = useState(false);
    const foldTimer = useRef<number | undefined>(undefined);
    const closeCompose = useCallback(() => {
        setComposeOpen(false);
        window.clearTimeout(foldTimer.current);
        const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setFolding(!still);
        if (!still)
            foldTimer.current = window.setTimeout(() => setFolding(false), FOLD_MS);
    }, []);
    useEffect(() => () => window.clearTimeout(foldTimer.current), []);
    const composeBox = useRef<HTMLElement | null>(null);
    const [when, setWhen] = useState(() => {
        const d = new Date();
        d.setMinutes(0, 0, 0);
        d.setHours(d.getHours() + 1);
        return toLocalInput(Math.floor(d.getTime() / 1000));
    });
    const dayDraft = useLocalDraft(`${draftPrefix}:day`, "", value => typeof value === "string" ? value : null);
    const day = dayDraft.value, setDay = dayDraft.change;
    const prefsSeed = `${todoPrefs.defaultPriority}|${todoPrefs.defaultDue}|${todoPrefs.showCompleted}`;
    const [seeded, setSeeded] = useState<string | null>(null);
    if (todo && seeded !== prefsSeed) {
        setSeeded(prefsSeed);
        if (seeded !== null || !draft.trim()) {
            setPrio0(todoPrefs.defaultPriority || null);
            setDay(defaultDueDay(todoPrefs.defaultDue));
        }
        setFilter(todoPrefs.showCompleted ? "all" : "active");
    }
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), everLoaded = useRef(!!firstCopy);
    const [nowS, setNowS] = useState(() => Math.floor(Date.now() / 1000));
    const alive = useRef(true);
    const { arm: armUndo, node: undoNode } = useUndo();
    const [reload, setReload] = useState(0);
    const writing = useRef(0);
    const version = useRef(0);
    const rowWrites = useRef(new Set<string>());
    const queued = useRef(false);
    const syncKey = useMemo(() => listKey(apiKind, inRef), [apiKind, inRef]);
    const refresh = useCallback(() => {
        if (writing.current > 0) {
            queued.current = true;
            return;
        }
        setReload((n) => n + 1);
    }, []);
    const begin = useCallback(() => { writing.current += 1; version.current += 1; }, []);
    const done = useCallback(() => {
        writing.current = Math.max(0, writing.current - 1);
        if (writing.current === 0 && queued.current) {
            queued.current = false;
            setReload((n) => n + 1);
        }
    }, []);
    const origin = useRef<string | null>(null);
    const announce = useCallback(() => notifyList(syncKey, origin.current), [syncKey]);
    useEffect(() => {
        const sub = subscribeList(syncKey, refresh, widget?.id);
        origin.current = sub.origin;
        return () => { origin.current = null; sub.off(); };
    }, [syncKey, refresh, widget?.id]);
    const queueAccount = listAccount(), queueTool = loadedTool?.id ?? inRef ?? "";
    const bulkSend = useCallback((body: Record<string, unknown>) => act(body, AbortSignal.timeout(12000)), []);
    const deferred = useTodoBulk(queueAccount, apiKind, queueTool, todo && items !== null, bulkSend, refresh);
    bulkLock.current = bulkBusy || !!deferred.job;
    useLayoutEffect(() => {
        const receipt = deferred.receipt;
        if (!receipt)
            return;
        const saved = new Map(receipt.items.map(row => [row.id, row]));
        const removed = new Set(receipt.removed);
        setItems(old => (old ?? []).filter(row => !removed.has(row.id)).map(row => saved.get(row.id) ?? row));
        deferred.consumeReceipt();
    }, [deferred.receipt, deferred.consumeReceipt]);
    useEffect(() => {
        if (deferred.error)
            setErr(deferred.error);
    }, [deferred.error]);
    useEffect(() => {
        if (deferred.message)
            setCopyStatus(deferred.message);
    }, [deferred.message]);
    useEffect(() => {
        if (!canEdit) {
            setSelecting(false);
            setSelected(new Set());
        }
    }, [canEdit]);
    useEffect(() => {
        if (!items)
            return;
        const ids = new Set(items.map(row => row.id));
        setSelected(old => [...old].every(id => ids.has(id)) ? old : new Set([...old].filter(id => ids.has(id))));
    }, [items]);
    useEffect(() => {
        if (isGuest() || !queueAccount || !queueTool)
            return;
        return subscribeListQueue(queueAccount, apiKind, queueTool, state => {
            if (!alive.current || listAccount() !== queueAccount)
                return;
            setItems(old => {
                const accepted = state.accepted ?? [], ids = new Set(accepted.map(row => row.id));
                if (old === null && !accepted.length && !state.jobs.length)
                    return old;
                const saved = (old ?? []).filter(row => !row.id.startsWith("tmp_o_") && !ids.has(row.id));
                const confirmed = [...saved, ...accepted], requests = new Set(confirmed.map(row => row.clientRequestId).filter(Boolean));
                return [...confirmed, ...state.jobs.filter(job => !requests.has(job.id)).map(job => job.row)];
            });
            const refused = state.rejected?.[0];
            for (const rejected of state.rejected ?? []) {
                refusedJobs.current.set(rejected.id, rejected);
                recoverDraft({
                    id: rejected.id, text: String(rejected.restore?.text ?? rejected.row.text),
                    qty: String(rejected.restore?.qty ?? rejected.row.qty ?? ""),
                    images: Array.isArray(rejected.restore?.images) ? rejected.restore.images.filter((image): image is string => typeof image === "string") : rejected.row.images ?? [],
                });
            }
            if (state.error || refused)
                setErr(state.error ?? refused!.refused!);
            else if (state.jobs.length && isOffline())
                setErr("Offline. Your saved changes will sync once you’re online.");
            else
                setErr(null);
        });
    }, [queueAccount, queueTool, apiKind, recoverDraft]);
    useEffect(() => {
        if (todo && loadedTool?.id)
            noteLayout(loadedTool.id, view);
    }, [todo, loadedTool?.id, view]);
    const loadRetries = useRef(0);
    useEffect(() => {
        alive.current = true;
        const ctl = new AbortController();
        const readVersion = version.current;
        const cached = !everLoaded.current && !isGuest() && queueAccount && queueTool ? cachedList(queueAccount, apiKind, queueTool) : null;
        if (cached && !everLoaded.current) {
            setItems(old => [...(cached.items as Item[]), ...(old ?? []).filter(row => row.id.startsWith("tmp_"))]);
            const tool = cached.tool as {
                id: string;
                name: string;
                options?: ToolOptions;
                preset?: string;
            } | undefined;
            if (tool?.id)
                setLoadedTool({ id: tool.id, name: tool.name });
            if (tool?.options)
                setOpts(tool.options);
            if (tool?.preset)
                setReminderPreset(wornPreset(tool));
            everLoaded.current = true;
        }
        act({ do: "read", tool: apiKind, in: inRef, data: { tz: new Date().getTimezoneOffset() } }, ctl.signal).then((r) => {
            if (ctl.signal.aborted || !alive.current)
                return;
            if (writing.current > 0 || readVersion !== version.current) {
                if (writing.current > 0)
                    queued.current = true;
                else
                    setReload(n => n + 1);
                return;
            }
            setNowS(Math.floor(Date.now() / 1000));
            if (r) {
                if (queueAccount && queueTool && !isGuest())
                    rememberList(queueAccount, apiKind, queueTool, r.data);
                const server = (r.data.items as Item[]) || [];
                const receipts = new Set(server.map(row => row.clientRequestId).filter(Boolean));
                setItems((prev) => [...server, ...(prev || []).filter(x => x.id.startsWith("tmp_") && !receipts.has(x.id.slice("tmp_o_".length)))]);
                const t = r.data.tool as {
                    id: string;
                    name: string;
                    options?: ToolOptions;
                    preset?: string;
                } | undefined;
                if (t?.id) {
                    setLoadedTool({ id: t.id, name: t.name });
                    if (queueAccount && !isGuest())
                        rememberList(queueAccount, apiKind, t.id, r.data);
                }
                if (t?.preset)
                    setReminderPreset(wornPreset(t));
                if (t?.options)
                    setOpts(t.options);
                loadRetries.current = 0;
                everLoaded.current = true;
                loadCard(null);
            }
            else if (loadRetries.current < 2 && !isOffline()) {
                loadRetries.current += 1;
                const wait = 1500 * loadRetries.current;
                window.setTimeout(() => {
                    if (alive.current)
                        setReload(n => n + 1);
                }, wait);
            }
            else {
                loadRetries.current = 0;
                if (!everLoaded.current)
                    loadCard({ text: loadTrouble(apiKind === "planner" ? "planner" : "list"), retry: () => setReload(n => n + 1) });
            }
        });
        return () => { alive.current = false; ctl.abort(); };
    }, [apiKind, inRef, reload, loadCard]);
    useEffect(() => {
        if (!(widget?.visible ?? widget?.active ?? true))
            return;
        return visibleInterval(() => setNowS(Math.floor(Date.now() / 1000)), 30000, true);
    }, [widget?.visible, widget?.active]);
    const fail = useCallback((what: string) => {
        if (alive.current)
            setErr(saveTrouble(what));
    }, []);
    const madeFor = useRef(new Map<string, string>());
    const revealAdded = useCallback((requestId: string, savedId?: string) => {
        if (!once(`list:${requestId}`))
            return;
        revealSoon(() => {
            const root = listRef.current, made = madeFor.current.get(requestId) ?? savedId;
            const line = root?.querySelector<HTMLElement>(`[data-request="${CSS.escape(requestId)}"]`)
                ?? (made ? root?.querySelector<HTMLElement>(`[data-id="${CSS.escape(made)}"]`) : null);
            return line?.querySelector<HTMLElement>(":scope > .wt-row-main") ?? line;
        }, { light: !todo });
    }, [todo]);
    const isDone = useCallback((it: Item) => reset && it.recurrence ? taskDone(it, nowS) : reset && it.recurrence !== null ? it.doneAt !== null && it.doneAt >= periodStart(reset, nowS) : it.done, [reset, nowS]);
    const addText = useCallback(async (raw: string, step?: {
        parent: Item;
        images?: string[];
        restore: (text: string, images: string[]) => void;
    }) => {
        if (!canEdit)
            return inputRefused("This app is read-only.");
        if (bulkLock.current)
            return inputRefused("Finish the bulk change before adding another task.");
        let text = raw.replace(/\s+/g, " ").trim().slice(0, TEXT_MAX);
        if (!text)
            return inputRefused("Enter an item before adding it.");
        if (!step) {
            queueDraft.current = "";
            setDraft("");
            setQty("");
            setDraftImages([]);
        }
        setErr(null);
        const now = Math.floor(Date.now() / 1000);
        setNowS(now);
        const weekly = todo && !step && !under ? everyWeekday(text) : null;
        const routineOn = (opts.features ?? []).includes("routine");
        const recurrence = weekly && routineOn ? { every: 1, unit: "week" as const, afterCompletion: false, weekdays: [weekly.weekday], timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } : undefined;
        const spoken = !dueOn || (weekly && !routineOn) ? null : recurrence && weekly ? parseWhen(`${weekly.text} ${weekly.word}`, new Date(), isRem) : parseWhen(text, new Date(), isRem);
        const dueAt = spoken ? spoken.at : isRem ? fromLocalInput(when) : dueOn ? fromDateInput(day) : null;
        if (spoken)
            text = spoken.text;
        else if (recurrence && weekly)
            text = weekly.text;
        const prio = step ? null : prioOn ? prio0 : null;
        const q = !step && qtyOn ? qty.replace(/\s+/g, " ").trim().slice(0, QTY_MAX) || null : null;
        const sec = step ? step.parent.section : sections ? (section && sections.includes(section) ? section : sections[0]) : null;
        const at = step ? (step.parent.day && step.parent.slot ? { day: step.parent.day, slot: step.parent.slot } : null)
            : grid ? (cell ?? { day: gridRows![0], slot: grid.cols[0] }) : null;
        const parent = step ? step.parent.id : under;
        const images = imagesOn ? step ? step.images ?? [] : draftImages : [];
        const tmp: Item = { ...(images.length ? { images } : {}), id: `${!isGuest() ? "tmp_o_" : "tmp_"}${crypto.randomUUID()}`, kind, text, done: false, doneAt: null, dueAt,
            qty: q, section: sec, day: at?.day ?? null, slot: at?.slot ?? null, parentId: parent,
            priority: prio, position: (todo && !step && !parent && todoPrefs.newTasks === "top" ? -1 : 1) * Number.MAX_SAFE_INTEGER, createdAt: now };
        setItems((xs) => [...(xs || []), tmp]);
        const requestId = tmp.id.replace(/^tmp_(o_)?/, "");
        revealAdded(requestId);
        begin();
        const request = { do: "add", tool: apiKind, in: inRef,
            data: { ...(parent ? { under: parent } : null),
                items: [{ text, ...(images.length ? { images } : {}), at: dueAt, qty: q, section: sec, day: at?.day, slot: at?.slot,
                        ...(!isGuest() && todo && !parent && !grid && todoPrefs.newTasks === "top" ? { position: Math.min(0, ...(items ?? []).filter(row => !row.parentId && row.section === sec && !row.id.startsWith("tmp_")).map(row => row.position)) - 1 } : {}),
                        priority: prio ?? undefined, repeat: isRem && isReminderRepeat(repeat) ? repeat : null, ...(recurrence ? { recurrence } : {}),
                        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }] } };
        if (!isGuest()) {
            try {
                if (!queueTool)
                    throw Error("Open this list online once before saving changes offline.");
                queueListAdd(queueAccount, apiKind, queueTool, { ...request, in: queueTool }, tmp, undefined, { text: raw, qty, images });
            }
            catch (error) {
                setItems(rows => (rows ?? []).filter(row => row.id !== tmp.id));
                if (step)
                    step.restore(text, images);
                else
                    recoverDraft({ id: requestId, text: raw, qty, images });
                setErr(error instanceof Error ? error.message : "Your input is kept.");
                return inputRefused(error instanceof Error ? error.message : "Your input is kept.");
            }
            finally {
                done();
            }
            return inputQueued();
        }
        let refusal = "";
        const r = await act(request, undefined, message => { refusal = message; });
        const made = r ? (r.data.items as Item[] | undefined)?.[0] : undefined;
        if (made)
            announce();
        done();
        if (!alive.current)
            return made ? inputSent() : inputRefused("App closed before the item was saved.");
        const first = made && todo && !step && !parent && !grid && todoPrefs.newTasks === "top"
            ? (items ?? []).filter(x => !x.parentId && !x.id.startsWith("tmp_") && x.id !== made.id
                && (!sections || listSection(sections, x.section) === listSection(sections, sec))).sort((a, b) => a.position - b.position)[0]
            : undefined;
        const shown = made && first ? { ...made, position: first.position - 1 } : made;
        if (shown) {
            if (madeFor.current.size > 50)
                madeFor.current.clear();
            madeFor.current.set(requestId, shown.id);
            setItems((xs) => (xs || []).some((x) => x.id === tmp.id) ? (xs || []).map((x) => (x.id === tmp.id ? shown : x)) : [...(xs || []), shown]);
        }
        if (made && first) {
            begin();
            const moved = await act({ do: "update", tool: apiKind, in: inRef, data: { match: made.id, before: first.id, placement: sections ? { section: sec } : {}, parentId: null } });
            if (moved)
                announce();
            done();
            if (!alive.current)
                return made ? inputSent() : inputRefused("App closed before the item was saved.");
            if (moved) {
                const ranks = new Map<string, number>();
                for (const v of [...(Array.isArray(moved.data.positions) ? moved.data.positions : []), moved.data.item]) {
                    const row = v as {
                        id?: string;
                        position?: number;
                    } | null;
                    if (row && typeof row.id === "string" && typeof row.position === "number")
                        ranks.set(row.id, row.position);
                }
                setItems(xs => (xs || []).map(x => ranks.has(x.id) ? { ...x, position: ranks.get(x.id)! } : x));
            }
            else {
                setItems(xs => (xs || []).map(x => x.id === made.id ? made : x));
                fail("move that to the top");
            }
        }
        if (!made) {
            setItems((xs) => (xs || []).filter((x) => x.id !== tmp.id));
            if (step)
                step.restore(text, images);
            else
                recoverDraft({ id: requestId, text: raw, qty, images });
            fail("save that");
        }
        return made ? inputSent() : inputRefused(refusal || "Could not save that item. Your input is kept in this app.");
    }, [draftImages, imagesOn, qty, section, sections, when, day, kind, isRem, dueOn, qtyOn, apiKind, inRef, fail,
        begin, done, announce, grid, gridRows, cell, under, prioOn, prio0, repeat, canEdit, todo, todoPrefs.newTasks, items, queueAccount, queueTool, revealAdded, recoverDraft]);
    const add = useCallback(() => addText(draft), [addText, draft]);
    useUniversalReceiver({ text: setDraft, send: add,
        image: imagesOn ? async (image) => {
            if (!image) {
                setDraftImages([]);
                return;
            }
            if (isGuest()) {
                openGate("signup", "pictures");
                throw Error("Sign in to attach pictures to this list.");
            }
            if (!queueTool)
                throw Error("Open this list online before attaching an image.");
            try {
                setDraftImages([await uploadListPicture("todo", queueTool, await inputImageFile(image))]);
            }
            catch (error) {
                setErr(error instanceof Error ? error.message : "Could not attach the image.");
                throw error;
            }
        } : undefined,
        unavailable: items === null ? "This list is still loading." : undefined, });
    const [stepAdd, setStepAdd] = useState<string | null>(null);
    const openStepAdd = useCallback((id: string) => {
        setUnder(null);
        setStepAdd(id);
        setCollapsed(old => {
            if (!old.has(id))
                return old;
            const next = new Set(old);
            next.delete(id);
            return next;
        });
    }, []);
    const patch = useCallback(async (it: Item, change: Partial<Item>, wire: Record<string, unknown>, what: string) => {
        if (!canEdit || bulkLock.current || it.id.startsWith("tmp_") || rowWrites.current.has(it.id))
            return false;
        rowWrites.current.add(it.id);
        setItems((xs) => (xs || []).map((x) => (x.id === it.id ? { ...x, ...change } : x)));
        begin();
        let errorMessage = "";
        const r = await act({ do: "update", tool: apiKind, in: inRef, data: { match: it.id, ...wire } }, undefined, message => { errorMessage = message; });
        if (r)
            announce();
        rowWrites.current.delete(it.id);
        done();
        if (!alive.current)
            return !!r;
        if (r)
            setItems((xs) => (xs || []).map((x) => (x.id === it.id ? (r.data.item as Item) : x)));
        else {
            setItems((xs) => (xs || []).map((x) => (x.id === it.id ? it : x)));
            if (errorMessage)
                setErr(errorMessage);
            else
                fail(what);
        }
        return !!r;
    }, [apiKind, inRef, fail, begin, done, announce, canEdit]);
    const saveEdit = useCallback((it: Item, wire: Record<string, unknown>) => {
        if (it.id.startsWith("tmp_") || rowWrites.current.has(it.id)) {
            setErr("This task is still saving. Try again in a moment.");
            return;
        }
        const change = editChange(wire);
        setEditingId(null);
        void patch(it, change, wire, "save that").then(saved => {
            if (saved || !alive.current)
                return;
            setRetryEdit({ ...it, ...change });
            showEditor(current => current ?? it.id);
        });
    }, [patch, setEditingId]);
    const toggle = useCallback((it: Item) => {
        if (hasFeature(opts, 'dependencies') && !isDone(it) && (it.blockedBy ?? []).some(id => { const target = items?.find(x => x.id === id); return !target || !isDone(target); })) {
            setErr('Complete the tasks this task is waiting on first.');
            return;
        }
        const done = !isDone(it);
        if (done && todo && todoPrefs.sound)
            setTimeout(playDoneSound, 0);
        setNowS(Math.floor(Date.now() / 1000));
        return patch(it, { done, doneAt: done ? Math.floor(Date.now() / 1000) : null }, { done, expectedCompletionCount: it.completionCount ?? 0, ...(it.repeat ? { expectedAt: it.dueAt } : {}) }, "update that");
    }, [isDone, patch, opts, items, todo, todoPrefs.sound]);
    const cyclePrio = useCallback((it: Item) => {
        const order = [null, 3, 2, 1];
        const next = order[(order.indexOf(it.priority ?? null) + 1) % order.length];
        return patch(it, { priority: next }, { priority: next ?? "none" }, "set that");
    }, [patch]);
    const configure = useCallback(async (data: Record<string, unknown>) => {
        if (!canEdit || bulkLock.current)
            return false;
        const wanted = cleanOptions(apiKind, { ...optionsRef.current, ...data });
        if (JSON.stringify(wanted) === JSON.stringify(optionsRef.current))
            return true;
        const revision = ++settingsVersion.current;
        optionsRef.current = wanted;
        setOpts(wanted);
        begin();
        const job = settingsQueue.current.catch(() => { }).then(async () => {
            if (revision !== settingsVersion.current) {
                done();
                return true;
            }
            const r = await act({ do: "update", tool: apiKind, in: inRef, data: { options: wanted } });
            if (r)
                announce();
            if (alive.current && revision === settingsVersion.current) {
                const t = r?.data.tool as {
                    options?: ToolOptions;
                } | undefined;
                if (t?.options) {
                    optionsRef.current = t.options;
                    setOpts(t.options);
                }
                if (!r) {
                    fail("save these settings");
                    queued.current = true;
                }
            }
            done();
            return !!r;
        });
        settingsQueue.current = job;
        return job;
    }, [apiKind, inRef, announce, canEdit, begin, done, fail]);
    const move = useCallback((it: Item) => {
        if (!sections)
            return;
        const at = sections.indexOf(listSection(sections, it.section));
        const next = sections[(at + 1) % sections.length];
        return patch(it, { section: next }, { section: next }, "move that");
    }, [sections, patch]);
    const remove = useCallback(async (it: Item) => {
        if (!canEdit || bulkLock.current || it.id.startsWith("tmp_") || rowWrites.current.has(it.id))
            return;
        const removed = todoSubtree(items ?? [], it.id), removedIds = new Set(removed.map(row => row.id));
        setItems(xs => (xs ?? []).filter(row => !removedIds.has(row.id)));
        if (under && removedIds.has(under))
            setUnder(null);
        begin();
        let errorMessage = "";
        const r = await act({ do: "remove", tool: apiKind, in: inRef, data: { match: it.id } }, undefined, message => { errorMessage = message; });
        if (r)
            announce();
        done();
        if (!alive.current)
            return;
        if (!r) {
            setItems((xs) => [...(xs || []), ...removed.filter(row => !(xs || []).some(x => x.id === row.id))]);
            if (errorMessage)
                setErr(errorMessage);
            else
                fail("remove that");
            return;
        }
        const gone = (r.data.item as Item | undefined) ?? it;
        const subtree = (r.data.items as Item[] | undefined) ?? [gone];
        armUndo({
            text: `Removed “${gone.text.length > 28 ? gone.text.slice(0, 27) + "…" : gone.text}”`,
            run: restoreListJob(subtree, gone.id, async (data) => {
                const back = await act({ do: "add", tool: apiKind, in: inRef, data });
                if (back) {
                    announce();
                    setReload((n) => n + 1);
                }
                return back ? back.data as {
                    items?: Item[];
                } : null;
            }, async (id, blockedBy) => {
                const result = await act({ do: "update", tool: apiKind, in: inRef, data: { match: id, blockedBy } });
                if (result) {
                    announce();
                    setReload(n => n + 1);
                }
                return !!result;
            }),
        });
    }, [apiKind, inRef, fail, begin, done, announce, armUndo, canEdit, items, under]);
    const resetAll = () => {
        if (!canEdit || bulkLock.current || writing.current)
            return;
        const rows = (currentItems.current ?? []).filter(row => isDone(row) && !row.id.startsWith("tmp_"));
        if (!todo) {
            void (async () => {
                bulkLock.current = true;
                setBulkBusy(true);
                let confirmed = 0;
                try {
                    for (const row of rows) {
                        const result = await act({ do: "update", tool: apiKind, in: inRef, data: { match: row.id, done: false, expectedCompletionCount: row.completionCount ?? 0 } });
                        if (!result)
                            break;
                        confirmed++;
                        announce();
                    }
                }
                finally {
                    bulkLock.current = false;
                    setBulkBusy(false);
                    refresh();
                    if (confirmed !== rows.length)
                        setErr(`Reset ${confirmed} of ${rows.length} ${rows.length === 1 ? "task" : "tasks"}. Review the list.`);
                }
            })();
            return;
        }
        if (rows.length) {
            armUndo(null);
            void deferred.stage("reset", rows, rows.map(row => row.id));
        }
    };
    const all = useMemo(() => {
        const job = deferred.job;
        if (!job) {
            const receipt = deferred.receipt;
            if (!receipt)
                return items || [];
            const saved = new Map(receipt.items.map(row => [row.id, row]));
            const removed = new Set(receipt.removed);
            return (items || []).filter(row => !removed.has(row.id)).map(row => saved.get(row.id) ?? row);
        }
        const ids = new Set(job.rows.map(row => row.id));
        return job.action === "delete" ? (items || []).filter(row => !ids.has(row.id))
            : (items || []).map(row => ids.has(row.id) ? { ...row, done: false, doneAt: null } : row);
    }, [items, deferred.job, deferred.receipt]);
    const toggleSelected = (id: string) => {
        if (bulkLock.current || id.startsWith("tmp_"))
            return;
        setSelected(old => {
            const next = new Set(old);
            if (next.has(id))
                next.delete(id);
            else
                next.add(id);
            return next;
        });
    };
    const deleteMany = (rows: Item[]) => {
        if (!canEdit || bulkLock.current || writing.current)
            return;
        const ids = new Set(rows.map(row => row.id));
        const roots = rows.filter(row => {
            let parent = row.parentId;
            const seen = new Set<string>();
            while (parent && !seen.has(parent)) {
                if (ids.has(parent))
                    return false;
                seen.add(parent);
                parent = all.find(item => item.id === parent)?.parentId ?? null;
            }
            return true;
        });
        const branches = new Map(roots.flatMap(row => todoSubtree(all, row.id)).map(row => [row.id, row]));
        if ([...branches.values()].some(row => row.id.startsWith("tmp_"))) {
            setErr("Wait for these tasks to finish saving.");
            return;
        }
        if (all.some(row => !branches.has(row.id) && row.blockedBy?.some(id => branches.has(id)))) {
            setErr("Other tasks depend on this selection. Include those tasks or remove their dependency links first.");
            return;
        }
        const owner = new Map<string, string>();
        for (const root of roots)
            for (const row of todoSubtree(all, root.id))
                owner.set(row.id, root.id);
        const remaining = new Map(roots.map(row => [row.id, row])), ordered: string[] = [];
        while (remaining.size) {
            const referenced = new Set<string>();
            for (const row of branches.values())
                if (remaining.has(owner.get(row.id) ?? "")) {
                    for (const id of row.blockedBy ?? []) {
                        const target = owner.get(id);
                        if (target && target !== owner.get(row.id))
                            referenced.add(target);
                    }
                }
            const ready = [...remaining.keys()].filter(id => !referenced.has(id));
            if (!ready.length) {
                setErr("These task groups depend on each other. Remove their dependency links before deleting.");
                return;
            }
            for (const id of ready) {
                ordered.push(id);
                remaining.delete(id);
            }
        }
        if (ordered.length) {
            armUndo(null);
            void deferred.stage("delete", [...branches.values()], ordered);
        }
    };
    const applySelection = async (action: "complete" | "section" | "date") => {
        if (!canEdit || bulkLock.current || writing.current || !selected.size)
            return;
        let rows = all.filter(row => selected.has(row.id) && !row.id.startsWith("tmp_"));
        if (action === "section") {
            if (!sections?.includes(bulkSection))
                return;
            if (rows.some(row => row.parentId && !selected.has(todoRoot(all, row.id)?.id ?? ""))) {
                setErr("Select standalone tasks to move sections. Subtasks stay with their parent.");
                return;
            }
        }
        if (action === "section")
            rows = [...new Map(rows.filter(row => !row.parentId).flatMap(row => todoSubtree(all, row.id)).map(row => [row.id, row])).values()];
        if (action === "complete") {
            rows = rows.filter(row => !isDone(row));
            const ordered: Item[] = [], remaining = new Map(rows.map(row => [row.id, row]));
            while (remaining.size) {
                const ready = [...remaining.values()].filter(row => !hasFeature(opts, "dependencies") || (row.blockedBy ?? []).every(id => ordered.some(item => item.id === id) || all.some(item => item.id === id && isDone(item))));
                if (!ready.length) {
                    setErr("Complete the blocking tasks first, or include them in this selection.");
                    return;
                }
                for (const row of ready) {
                    ordered.push(row);
                    remaining.delete(row.id);
                }
            }
            rows = ordered;
        }
        if (rows.some(row => row.id.startsWith("tmp_"))) {
            setErr("Wait for these tasks to finish saving.");
            return;
        }
        if (!rows.length) {
            setBulkMessage("These tasks are already complete.");
            return;
        }
        bulkLock.current = true;
        setBulkBusy(true);
        begin();
        let confirmed = 0;
        const actor = listAccount();
        try {
            for (const original of rows) {
                if (!alive.current || listAccount() !== actor)
                    break;
                const current = currentItems.current?.find(row => row.id === original.id);
                if (!current || rowWrites.current.has(current.id))
                    break;
                const wire = action === "complete" ? { done: true, expectedCompletionCount: current.completionCount ?? 0, tz: new Date().getTimezoneOffset() }
                    : action === "section" ? { section: bulkSection } : { at: bulkDate ? fromDateInput(bulkDate) : null };
                const reply = await act({ do: "update", tool: apiKind, in: inRef, data: { match: current.id, ...wire } }, undefined, message => setErr(message));
                const saved = reply?.data.item as Item | undefined;
                if (!saved || (action === "complete" && !saved.done) || (action === "section" && saved.section !== bulkSection) || (action === "date" && saved.dueAt !== wire.at))
                    break;
                setItems(old => (old ?? []).map(row => row.id === saved.id ? saved : row));
                confirmed++;
                setBulkMessage(`Saved ${confirmed} of ${rows.length} ${rows.length === 1 ? noun[0] : noun[1]}…`);
                announce();
                setSelected(old => { const next = new Set(old); next.delete(saved.id); return next; });
            }
            if (alive.current) {
                setBulkMessage(`${confirmed} of ${rows.length} ${rows.length === 1 ? "task" : "tasks"} ${action === "complete" ? "completed" : "updated"}.`);
                if (confirmed !== rows.length)
                    setErr(`Saved ${confirmed} of ${rows.length} ${rows.length === 1 ? "task" : "tasks"}. Review the list before trying again.`);
            }
        }
        finally {
            bulkLock.current = false;
            setBulkBusy(false);
            done();
            refresh();
        }
    };
    const parentTasks = useMemo(() => all.filter(t => !t.id.startsWith("tmp_")).sort((a, b) => a.position - b.position), [all]);
    const parentsWithSteps = useMemo(() => new Set(all.flatMap(t => t.parentId ? [t.parentId] : [])), [all]);
    const allSubtasksCollapsed = parentsWithSteps.size > 0 && [...parentsWithSteps].every(id => collapsed.has(id));
    const matching = useMemo(() => matchingItemIds(all.map(t => ({ ...t, text: [t.text, hasFeature(opts, 'notes') ? t.notes : '', hasFeature(opts, 'tags') ? (t.tags ?? []).join(' ') : ''].filter(Boolean).join(' ') })), query), [all, query, opts]);
    const open = all.filter((t) => !isDone(t)).length;
    const todayBounds = useMemo(() => {
        const date = new Date(nowS * 1000);
        date.setHours(0, 0, 0, 0);
        const start = date.getTime() / 1000;
        date.setDate(date.getDate() + 1);
        return { start, end: date.getTime() / 1000 };
    }, [nowS]);
    const passes = useCallback((t: Item) => {
        if (tagFilter && hasFeature(opts, 'tags') && !t.tags?.includes(tagFilter))
            return false;
        if (filter === 'all')
            return true;
        if (filter === 'done')
            return isDone(t);
        if (isDone(t))
            return false;
        const { start, end } = todayBounds;
        const at = hasFeature(opts, 'schedule') ? t.scheduledAt ?? (dueOn ? t.dueAt : null) : (dueOn ? t.dueAt : null);
        if (filter === 'today')
            return [at, dueOn ? t.dueAt : null].some(value => !!value && value >= start && value < end);
        if (filter === 'upcoming')
            return !!at && at >= end;
        if (filter === 'overdue')
            return !!t.dueAt && t.dueAt < nowS;
        if (filter === 'blocked')
            return (t.blockedBy ?? []).some(id => { const target = all.find(x => x.id === id); return !target || !isDone(target); });
        return true;
    }, [all, dueOn, filter, isDone, nowS, opts, tagFilter, todayBounds]);
    const archivedIds = useMemo(() => {
        if (!todo)
            return new Set<string>();
        const ids = new Set(all.filter(isDone).map(row => row.id));
        const byId = new Map(all.map(row => [row.id, row]));
        for (const row of all)
            if (!isDone(row)) {
                let parent = row.parentId;
                const seen = new Set<string>();
                while (parent && !seen.has(parent)) {
                    seen.add(parent);
                    ids.delete(parent);
                    parent = byId.get(parent)?.parentId ?? null;
                }
            }
        return ids;
    }, [all, isDone, todo]);
    const archivedRows = useMemo(() => {
        const ids = new Set(all.filter(row => archivedIds.has(row.id) && matching.has(row.id) && (!tagFilter || row.tags?.includes(tagFilter))).map(row => row.id));
        const byId = new Map(all.map(row => [row.id, row]));
        for (const id of [...ids]) {
            let parent = byId.get(id)?.parentId;
            const seen = new Set<string>();
            while (parent && archivedIds.has(parent) && !seen.has(parent)) {
                seen.add(parent);
                ids.add(parent);
                parent = byId.get(parent)?.parentId;
            }
        }
        const children = new Map<string, Item[]>();
        for (const row of all)
            if (row.parentId) {
                const list = children.get(row.parentId) ?? [];
                list.push(row);
                children.set(row.parentId, list);
            }
        const include = (id: string) => {
            for (const child of children.get(id) ?? [])
                if (archivedIds.has(child.id)) {
                    ids.add(child.id);
                    include(child.id);
                }
        };
        for (const id of [...ids])
            if (!archivedIds.has(byId.get(id)?.parentId ?? ""))
                include(id);
        return all.filter(row => ids.has(row.id));
    }, [all, archivedIds, matching, tagFilter]);
    const archivedRoots = archivedRows.filter(row => !row.parentId || !archivedIds.has(row.parentId));
    const archiveChildren = useMemo(() => {
        const children = new Map<string, Item[]>();
        for (const row of archivedRows)
            if (row.parentId) {
                const list = children.get(row.parentId) ?? [];
                list.push(row);
                children.set(row.parentId, list);
            }
        for (const list of children.values())
            list.sort((a, b) => a.position - b.position);
        return children;
    }, [archivedRows]);
    const archiveVisible = todo && (filter === "all" || filter === "done") && archivedRoots.length > 0;
    const foldSections = !!sections && !grid && view !== "calendar";
    const archivedBySection = useMemo(() => {
        const bySection = new Map<string, {
            roots: Item[];
            count: number;
        }>();
        const byId = new Map(archivedRows.map(row => [row.id, row]));
        const rootOf = (row: Item) => {
            let at = row;
            const seen = new Set<string>();
            while (at.parentId && byId.has(at.parentId) && !seen.has(at.id)) {
                seen.add(at.id);
                at = byId.get(at.parentId)!;
            }
            return at;
        };
        for (const row of archivedRows) {
            const root = rootOf(row), key = foldSections && sections ? listSection(sections, root.section) ?? "" : "";
            const entry = bySection.get(key) ?? { roots: [], count: 0 };
            entry.count++;
            if (root === row)
                entry.roots.push(row);
            bySection.set(key, entry);
        }
        return bySection;
    }, [archivedRows, foldSections, sections]);
    const foldOpen = (key: string) => filter === "done" || completedOpen.has(key);
    const kids = useMemo(() => {
        const m = new Map<string, Item[]>();
        for (const t of all)
            if (t.parentId && !archivedIds.has(t.id) && matching.has(t.id) && (!todo || passes(t)))
                m.set(t.parentId, [...(m.get(t.parentId) ?? []), t]);
        if (todo)
            for (const children of m.values())
                children.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
        return m;
    }, [all, matching, todo, passes, archivedIds]);
    const stepCounts = useMemo(() => {
        const m = new Map<string, {
            done: number;
            total: number;
        }>();
        for (const t of all)
            if (t.parentId) {
                const c = m.get(t.parentId) ?? { done: 0, total: 0 };
                c.total++;
                if (isDone(t))
                    c.done++;
                m.set(t.parentId, c);
            }
        return m;
    }, [all, isDone]);
    const shown = useMemo(() => {
        const top = all.filter((t) => !t.parentId && matching.has(t.id));
        const visibleRoots = new Set(all.filter(t => matching.has(t.id) && passes(t)).map(t => todoRoot(all, t.id)?.id));
        const xs = top.filter(t => visibleRoots.has(t.id) && !archivedIds.has(t.id));
        if (todo)
            return [...xs].sort((a, b) => (taskSort === "due" ? (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity)
                : taskSort === "priority" ? (b.priority ?? 0) - (a.priority ?? 0) : 0) || a.position - b.position || a.id.localeCompare(b.id));
        if (dueOn)
            return [...xs].sort((a, b) => Number(isDone(a)) - Number(isDone(b))
                || (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity)
                || (prioOn ? (b.priority ?? 0) - (a.priority ?? 0) : 0) || a.createdAt - b.createdAt);
        if (grid)
            return xs;
        const byPrio = (a: Item, b: Item) => prioOn ? (b.priority ?? 0) - (a.priority ?? 0) : 0;
        if (view === "board")
            return [...xs].sort((a, b) => byPrio(a, b) || a.position - b.position);
        return [...xs].sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || byPrio(a, b) || a.position - b.position);
    }, [all, matching, passes, dueOn, isDone, grid, view, prioOn, todo, taskSort, archivedIds]);
    const byWhen = useMemo(() => {
        if (todo || !dueOn || grid || sections)
            return null;
        const midnight = new Date(nowS * 1000);
        midnight.setHours(23, 59, 59, 0);
        const end = Math.floor(midnight.getTime() / 1000);
        const g: {
            name: string;
            late?: boolean;
            rows: Item[];
        }[] = [
            { name: "Overdue", late: true, rows: [] }, { name: "Today", rows: [] },
            { name: "Upcoming", rows: [] }, { name: "No date", rows: [] }, { name: "Done", rows: [] }
        ];
        for (const t of shown) {
            if (isDone(t))
                g[4].rows.push(t);
            else if (t.dueAt === null)
                g[3].rows.push(t);
            else if (t.dueAt < nowS)
                g[0].rows.push(t);
            else if (t.dueAt <= end)
                g[1].rows.push(t);
            else
                g[2].rows.push(t);
        }
        return g.filter((x) => x.rows.length);
    }, [todo, dueOn, grid, sections, shown, nowS, isDone]);
    const listRef = useRef<HTMLDivElement>(null);
    const listRoot = useRef<HTMLDivElement>(null);
    const tabbedList = useTabbedScrollUnder(listRoot, pilotList && items !== null);
    const reorderBusy = useRef(false);
    const expandParents = useCallback((id: string) => setCollapsed(old => {
        const next = new Set(old), seen = new Set<string>();
        let parent = all.find(row => row.id === id);
        while (parent && !seen.has(parent.id)) {
            seen.add(parent.id);
            next.delete(parent.id);
            parent = all.find(row => row.id === parent!.parentId);
        }
        return next;
    }), [all]);
    const moveTo = useCallback(async (id: string, to: {
        id: string;
        below: boolean;
        placement?: TreePlacement;
        parentId?: string | null;
    }, revealParent = true) => {
        if (bulkLock.current || reorderBusy.current || rowWrites.current.size > 0 || !canEdit || !reorderOn || id === to.id || id.startsWith("tmp_") || to.id.startsWith("tmp_"))
            return false;
        const it = all.find((x) => x.id === id);
        const target = all.find(x => x.id === to.id);
        const parentId = todo && to.parentId !== undefined ? to.parentId : it?.parentId ?? null;
        const treeError = it && todo ? todoParentError(all, id, parentId) : null;
        if (!it || (parentId !== it.parentId && !!treeError)
            || (to.id && !target) || (target && parentId !== target.parentId)
            || (!todo && target && ((view !== "board" && isDone(it) !== isDone(target))
                || (prioOn && (it.priority ?? 0) !== (target.priority ?? 0)))))
            return false;
        const location = to.placement ?? {};
        const siblings = all.filter(x => x.parentId === parentId && x.id !== it.id).sort((a, b) => a.position - b.position);
        const anchor = to.id ? siblings.findIndex(x => x.id === to.id) : 0;
        if (anchor < 0)
            return false;
        reorderBusy.current = true;
        const lower = siblings[anchor - (to.below && to.id ? 0 : 1)], upper = siblings[anchor + (to.below && to.id ? 1 : 0)];
        const low = lower?.position ?? (upper?.position ?? 1) - 2;
        const high = upper?.position ?? (lower?.position ?? -1) + 2;
        const midpoint = (low + high) / 2;
        const optimistic = new Map<string, number>();
        if (low < midpoint && midpoint < high)
            optimistic.set(it.id, midpoint);
        else {
            const ordered = [...siblings];
            ordered.splice(anchor + Number(to.below), 0, it);
            ordered.forEach((item, index) => optimistic.set(item.id, (index + 1) * 1024));
        }
        const previous = new Map(all.map(item => [item.id, item.position]));
        setItems(xs => (xs || []).map(x => optimistic.has(x.id) ? { ...x, position: optimistic.get(x.id)!, ...(x.id === id ? { ...location, parentId } : {}) } : x));
        if (parentId && revealParent)
            expandParents(parentId);
        begin();
        const atomicPlacement = todo || apiKind === "planner";
        const changedLocation = Object.fromEntries(Object.entries(location).filter(([key, value]) => it[key as keyof Item] !== value));
        const relocated = !atomicPlacement && Object.keys(changedLocation).length
            ? await act({ do: "update", tool: apiKind, in: inRef, data: { match: id, ...changedLocation } }, undefined, message => setErr(message)) : null;
        const locationReady = atomicPlacement || !Object.keys(changedLocation).length || !!relocated;
        const r = locationReady ? await act({ do: "update", tool: apiKind, in: inRef,
            data: { match: id, ...(to.below ? { after: to.id } : { before: to.id }), ...(atomicPlacement ? { placement: location, ...(todo ? { parentId } : {}) } : {}) } }, undefined, message => setErr(message)) : null;
        if (!r && relocated)
            await act({ do: "update", tool: apiKind, in: inRef, data: { match: id, ...Object.fromEntries(Object.keys(changedLocation).map(key => [key, it[key as keyof Item] ?? null])) } }, undefined, message => setErr(message));
        if (r) {
            const changed = Array.isArray(r.data.positions) ? r.data.positions : [r.data.item];
            const positions = new Map<string, number>();
            for (const value of changed) {
                const item = value as {
                    id?: string;
                    position?: number;
                } | null;
                if (item && typeof item.id === "string" && typeof item.position === "number" && Number.isFinite(item.position))
                    positions.set(item.id, item.position);
            }
            setItems(xs => (xs ?? []).map(x => x.id === id && r.data.item ? r.data.item as Item : positions.has(x.id) ? { ...x, position: positions.get(x.id)! } : x));
            announce();
            {
                const originalSiblings = all.filter(x => x.parentId === it.parentId).sort((a, b) => a.position - b.position);
                const originalIndex = originalSiblings.findIndex(x => x.id === id);
                const next = originalSiblings[originalIndex + 1], previous = originalSiblings[originalIndex - 1];
                const originalPlacement: TreePlacement = grid ? gridCell(grid, it.day, it.slot) : sections ? { section: listSection(sections, it.section) } : {};
                armUndo({ text: `Moved “${it.text.slice(0, 40)}”`, run: async () => {
                        begin();
                        if (!atomicPlacement && Object.keys(changedLocation).length && !await act({ do: "update", tool: apiKind, in: inRef, data: { match: id, ...Object.fromEntries(Object.keys(changedLocation).map(key => [key, it[key as keyof Item] ?? null])) } }, undefined, message => setErr(message))) {
                            done();
                            return false;
                        }
                        const restored = await act({ do: "update", tool: apiKind, in: inRef, data: { match: id, ...(atomicPlacement ? { placement: originalPlacement, ...(todo ? { parentId: it.parentId } : {}) } : {}),
                                ...(next ? { before: next.id } : previous ? { after: previous.id } : { before: "" }) } }, undefined, message => setErr(message));
                        if (restored) {
                            announce();
                            setReload(n => n + 1);
                        }
                        done();
                        return !!restored;
                    } });
            }
        }
        done();
        reorderBusy.current = false;
        if (!alive.current)
            return;
        if (!r) {
            setItems(xs => (xs ?? []).map(x => optimistic.has(x.id) && x.position === optimistic.get(x.id)
                ? { ...x, position: previous.get(x.id) ?? x.position, ...(x.id === id ? { parentId: it.parentId, ...Object.fromEntries(Object.keys(location).map(key => [key, it[key as keyof Item]])) } : {}) } : x));
        }
        setReload((n) => n + 1);
        return !!r;
    }, [all, canEdit, reorderOn, view, isDone, prioOn, sections, apiKind, inRef, begin, done, announce, todo, grid, armUndo, expandParents]);
    const cloneTo = useCallback(async (id: string, to: TreeDrop): Promise<boolean> => {
        if (!canEdit || !todo || bulkLock.current || reorderBusy.current || !reorderOn)
            return false;
        const source = todoSubtree(items ?? [], id), root = source.find(row => row.id === id);
        if (!root || source.some(row => row.id.startsWith("tmp_")))
            return false;
        const parentId = to.parentId ?? null, location = to.placement ?? {};
        if (parentId && todoParentError(all, id, parentId))
            return false;
        const rows = source.map(row => row.id === id ? { ...row, ...location, parentId } as Item : row);
        let made: string | null = null;
        reorderBusy.current = true;
        begin();
        try {
            const copied = await restoreListJob(rows, id, async (data) => {
                const back = await act({ do: "add", tool: apiKind, in: inRef, data }, undefined, message => setErr(message));
                const first = (back?.data.items as Item[] | undefined)?.[0];
                if (first && !made)
                    made = first.id;
                return back ? back.data as {
                    items?: Item[];
                } : null;
            })();
            if (!made) {
                fail("clone that");
                return false;
            }
            const copy: string = made;
            const placed = await act({ do: "update", tool: apiKind, in: inRef,
                data: { match: copy, ...(to.below ? { after: to.id } : { before: to.id }), placement: location, parentId } }, undefined, message => setErr(message));
            announce();
            armUndo({ text: `Cloned “${root.text.length > 28 ? root.text.slice(0, 27) + "…" : root.text}”`, run: async () => {
                    begin();
                    const back = await act({ do: "remove", tool: apiKind, in: inRef, data: { match: copy } }, undefined, message => setErr(message));
                    if (back)
                        announce();
                    done();
                    setReload(n => n + 1);
                    return !!back;
                } });
            if (!copied)
                setErr("Cloned the task, but some of its subtasks could not be copied.");
            else if (!placed)
                setErr("Cloned the task, but its position could not be saved.");
            return copied && !!placed;
        }
        finally {
            reorderBusy.current = false;
            done();
            setReload(n => n + 1);
        }
    }, [canEdit, todo, reorderOn, items, all, apiKind, inRef, begin, done, announce, armUndo, fail]);
    const swipe = useRef<Swipe | null>(null);
    const swipeClickUntil = useRef(0);
    const markLegacySwipe = (element: HTMLElement, value?: string) => {
        for (let line = element.closest<HTMLElement>(".wt-line,.wt-sub"); line; line = line.parentElement?.closest<HTMLElement>(".wt-line,.wt-sub") ?? null) {
            if (value === undefined) {
                if (line.hasAttribute("data-legacy-swipe"))
                    line.removeAttribute("data-legacy-swipe");
            }
            else if (line.dataset.legacySwipe !== value)
                line.dataset.legacySwipe = value;
        }
    };
    const cancelSwipe = useCallback(() => {
        const sw = swipe.current;
        swipe.current = null;
        if (!sw)
            return;
        if (sw.card && sw.line) {
            if (sw.axis === "x")
                settleCard(sw.card, sw.line, 260, SWIPE_HOME);
            return;
        }
        sw.el.style.transform = "";
        delete sw.el.dataset.swipe;
        delete sw.el.dataset.swipeDir;
        markLegacySwipe(sw.el);
    }, []);
    const beginDrag = () => { cancelSwipe(); begin(); };
    const copyTo = async (id: string, target: TreeDrop, destination: Omit<TreeDestination, "root">): Promise<boolean> => {
        target = destination.normalizeDrop?.(target) ?? target;
        const it = all.find(item => item.id === id);
        if (!it)
            return false;
        const p = target.placement as {
            day?: string;
            slot?: string;
            section?: string;
            at?: number | null;
        };
        const text = destination.kind === "note" ? taskAsNote(all, it) : it.text;
        destination.hold();
        try {
            const r = await dragAct({ do: "add", tool: destination.kind, in: destination.id, data: { items: [{ text, at: destination.copyAt !== undefined ? destination.copyAt : p.at !== undefined ? p.at : it.dueAt, ...(destination.kind === "reminder" && it.images?.length ? { images: it.images } : {}), ...(p.day ? { day: p.day } : {}), ...(p.slot ? { slot: p.slot } : {}), ...(p.section ? { section: p.section } : {}) }], tz: new Date().getTimezoneOffset() } });
            setErr(null);
            const made = ((r.data.items as {
                id?: string;
            }[] | undefined)?.[0] ?? (r.data.item as {
                id?: string;
            } | undefined) ?? (r.data.pages as {
                id?: string;
            }[] | undefined)?.[0])?.id;
            if (made)
                (destination.offerUndo ?? armUndo)({ text: `Copied to ${destination.name}`, run: async () => {
                        const back = await act({ do: "remove", tool: destination.kind, in: destination.id, data: { match: made } }, undefined, message => setErr(message));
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
    const confirmTransfer = async (names: string[], destination = loadedTool?.name ?? "this To-do"): Promise<boolean> => {
        if (!alive.current || !canEdit || !loadedTool || transferDecision.current)
            return false;
        try {
            return await new Promise<boolean>(resolve => { transferDecision.current = resolve; setTransferPrompt({ names, destination }); });
        }
        finally {
            transferDecision.current = null;
            if (alive.current)
                setTransferPrompt(null);
        }
    };
    const transferTo = async (id: string, target: TreeDrop, destination: Omit<TreeDestination, "root">): Promise<boolean> => {
        if (!loadedTool || reorderBusy.current || !canEdit || !destination.valid())
            return false;
        target = destination.normalizeDrop?.(target) ?? target;
        if (destination.kind !== "todo" || apiKind !== "todo")
            return copyTo(id, target, destination);
        const family = todoTransferFamily(all, id).sort((a, b) => Number(b.id === id) - Number(a.id === id));
        if (!family.length)
            return false;
        const linked = family.filter(item => !item.parentId && item.id !== id);
        reorderBusy.current = true;
        begin();
        destination.hold();
        let painted = false;
        const ids = family.map(item => item.id);
        try {
            if (linked.length) {
                const sourceVisible = alive.current && (widget?.visible ?? widget?.active ?? true), names = linked.map(item => item.text);
                const accepted = sourceVisible ? await confirmTransfer(names, destination.name) : await destination.confirmTransfer?.(names);
                if (!accepted || !destination.valid() || (sourceVisible && !alive.current))
                    return false;
            }
            const operation = crypto.randomUUID();
            setItems(rows => (rows ?? []).filter(item => !ids.includes(item.id)));
            destination.paint(family, target, id);
            painted = true;
            const body = { do: 'update', tool: 'todo', in: loadedTool.id, data: { to: destination.id, operation, match: id, ids, anchor: target.id, below: target.below, placement: target.placement, parentId: target.parentId } };
            const result = await sendTodoTransfer(body);
            if (result.done) {
                announce();
                setErr(null);
                armUndo(null);
                const redated = (await Promise.resolve(destination.landed?.(id, target, family)).catch(() => false)) === true;
                const original = all.find(item => item.id === id)!, location = todoRoot(all, id) ?? original;
                const placement: TreePlacement = grid ? gridCell(grid, location.day, location.slot) : sections ? { section: listSection(sections, location.section) } : {};
                const roots = all.filter(item => item.parentId === original.parentId && (original.parentId || placementKey(grid ? gridCell(grid, item.day, item.slot) : sections ? { section: listSection(sections, item.section) } : {}) === placementKey(placement))).sort((a, b) => a.position - b.position);
                const from = roots.findIndex(item => item.id === id), next = roots.slice(from + 1).find(item => !ids.includes(item.id));
                const previous = roots.slice(0, from).reverse().find(item => !ids.includes(item.id));
                if (!linked.length)
                    (destination.offerUndo ?? armUndo)({ text: `Moved to ${destination.name}`, run: async () => {
                            begin();
                            destination.hold();
                            try {
                                const restored = await sendTodoTransfer({ do: 'update', tool: 'todo', in: destination.id, data: { to: loadedTool.id, operation: crypto.randomUUID(), match: id, ids, anchor: next?.id ?? previous?.id ?? '', below: !next && !!previous, placement, parentId: original.parentId } });
                                if (restored.done) {
                                    announce();
                                    setErr(null);
                                    if (redated && await act({ do: 'update', tool: 'todo', in: loadedTool.id, data: { match: id, at: original.dueAt ?? null } }, undefined, message => setErr(message)))
                                        announce();
                                }
                                else
                                    setErr(restored.error ?? 'Could not undo this move.');
                                return restored.done;
                            }
                            finally {
                                done();
                                destination.release();
                                refresh();
                                destination.refresh();
                            }
                        } });
                return true;
            }
            if (!result.uncertain) {
                destination.remove(ids);
                setItems(rows => [...(rows ?? []).filter(item => !ids.includes(item.id)), ...family]);
            }
            throw new Error(result.error ?? 'Could not move this task.');
        }
        finally {
            reorderBusy.current = false;
            done();
            destination.release();
            if (painted) {
                refresh();
                destination.refresh();
            }
        }
    };
    const treeTool = loadedTool ? { ...loadedTool, kind: apiKind, refresh, remove: (ids: string[]) => setItems(rows => (rows ?? []).filter(row => !ids.includes(row.id))), paint: (moving: Item[], target: TreeDrop, rootId: string) => setItems(rows => {
            const current = (rows ?? []).filter(row => !moving.some(item => item.id === row.id));
            const roots = current.filter(row => row.parentId === target.parentId).sort((a, b) => a.position - b.position);
            const index = target.id ? roots.findIndex(row => row.id === target.id) + Number(target.below) : 0;
            const movingRoots = moving.filter(row => row.id === rootId || !row.parentId), ordered = [...roots];
            ordered.splice(Math.max(0, index), 0, ...movingRoots);
            const ranks = new Map(ordered.map((row, index) => [row.id, (index + 1) * 1024]));
            return [...current, ...moving.map(row => ({ ...row, ...(movingRoots.some(root => root.id === row.id) ? { ...target.placement, parentId: target.parentId } : {}) }))].map(row => ({ ...row, position: ranks.get(row.id) ?? row.position }));
        }) } : undefined;
    const normalizeDrop = (target: TreeDrop): TreeDrop => {
        const anchor = all.find(row => row.id === target.id);
        const location = anchor ? (todoRoot(all, anchor.id) ?? anchor) : null;
        return { ...target, placement: target.parentId ? {} : grid ? gridCell(grid, target.placement.day ?? location?.day, target.placement.slot ?? location?.slot)
                : sections ? { section: listSection(sections, location?.section ?? target.placement.section) } : {} };
    };
    const treeDrag = useTreeDrag({
        maxDepth: TODO_MAX_DEPTH,
        tool: treeTool,
        onTransfer: transferTo,
        confirmTransfer,
        undo: armUndo,
        normalizeDrop,
        onFocus: () => {
            if (widget)
                focusToolForDrag(widget.id);
        },
        onSetCollapsed: (id, closed) => flushSync(() => setCollapsed(old => {
            const next = new Set(old);
            if (closed)
                next.add(id);
            else
                next.delete(id);
            return next;
        })),
        ownDrops: reorderOn,
        onClone: todo && canEdit ? cloneTo : undefined,
        acceptDrop: (id, target) => {
            if (todo)
                return true;
            const source = all.find(row => row.id === id), anchor = all.find(row => row.id === target.id);
            return !!source && target.parentId === source.parentId && (!anchor || (view === 'board' || isDone(source) === isDone(anchor)) && (!prioOn || (source.priority ?? 0) === (anchor.priority ?? 0)));
        },
        root: listRef, enabled: canEdit && (widget?.active ?? true),
        scope: JSON.stringify([syncKey, view, filter, query, tagFilter, sections, grid, taskSort]),
        blocked: () => bulkLock.current || selecting || reorderBusy.current || writing.current > 0 || editingId !== null,
        onStart: beginDrag, onEnd: done, onDrop: (id, target: TreeDrop) => moveTo(id, target, false).then(Boolean),
    });
    const placementOf = (t: Item): TreePlacement => grid ? gridCell(grid, t.day, t.slot) : sections ? { section: listSection(sections, t.section) } : {};
    const laneProps = (p: TreePlacement, label: string) => ({ "data-list-lane": placementKey(p), "data-placement": JSON.stringify(p), "data-lane-label": label });
    const SWIPE_GO = 56;
    const swipeStart = useCallback((e: ReactPointerEvent<HTMLElement>, t: Item) => {
        if (e.defaultPrevented || bulkLock.current || selecting || !canEdit || view !== "list" || e.pointerType === "mouse" || treeDrag.session.current)
            return;
        if (e.currentTarget.closest(".tw-mobile") && (e.clientX <= 40 || e.clientX >= window.innerWidth - 40))
            return;
        if ((e.target as Element | null)?.closest?.("button,a,input,select,textarea,summary,[role=button],[contenteditable=true]"))
            return;
        const scroller = listRef.current;
        if (todo && scroller && scroller.scrollWidth > scroller.clientWidth)
            return;
        const el = e.currentTarget as HTMLElement;
        const card = todo ? el.parentElement : null, line = card?.parentElement ?? null;
        swipe.current = { id: t.id, x: e.clientX, y: e.clientY, axis: "", el, card, line, w: 0, at: 0, t: e.timeStamp, vx: 0, armed: false };
    }, [canEdit, view, todo, treeDrag.session, selecting]);
    const swipeAllowed = useCallback((target: Element) => !!swipe.current?.el.contains(target), []);
    useSwipeSurfaces(listRef, canEdit && view === "list", ".wt-line, .wt-sub", swipeAllowed);
    const swipeMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
        const sw = swipe.current;
        if (!sw)
            return;
        if (listRef.current?.matches(".list-dragging,.wt-reordering")) {
            cancelSwipe();
            return;
        }
        const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
        if (!sw.axis) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8)
                return;
            sw.axis = (touchHeld() || Math.abs(dx) > Math.abs(dy)) ? "x" : "y";
            if (sw.axis === "x") {
                sw.el.setPointerCapture?.(e.pointerId);
                if (sw.card && sw.line) {
                    const { card, line } = sw;
                    swipeGen.set(line, (swipeGen.get(line) ?? 0) + 1);
                    clearCard(card, line);
                    sw.w = card.offsetWidth;
                    sw.t = e.timeStamp;
                    line.style.setProperty("--sw-l", `${card.offsetLeft}px`);
                    line.style.setProperty("--sw-w", `${sw.w}px`);
                    line.style.setProperty("--sw-h", `${card.offsetHeight}px`);
                }
            }
        }
        if (sw.axis !== "x")
            return;
        if (sw.card && sw.line) {
            moveCard(sw, sw.card, sw.line, dx, e.timeStamp);
            return;
        }
        const at = Math.max(-120, Math.min(120, dx));
        sw.el.style.transform = `translateX(${at}px)`;
        if (Math.abs(at) > 4)
            sw.el.dataset.swipeDir = at > 0 ? "right" : "left";
        else
            delete sw.el.dataset.swipeDir;
        const armed = Math.abs(at) >= SWIPE_GO ? (at > 0 ? "tick" : "kill") : "";
        if (sw.el.dataset.swipe !== armed)
            sw.el.dataset.swipe = armed;
        markLegacySwipe(sw.el, armed);
    }, [cancelSwipe]);
    const swipeEnd = useCallback((t: Item) => {
        const sw = swipe.current;
        swipe.current = null;
        if (!sw)
            return;
        if (sw.card && sw.line) {
            if (sw.axis !== "x")
                return;
            swipeClickUntil.current = Date.now() + 400;
            const { card, line } = sw, arm = swipeArm(sw.w), dir = Math.sign(sw.at), a = Math.abs(sw.at);
            const fling = dir !== 0 && Math.sign(sw.vx) === dir && Math.abs(sw.vx) >= 0.9 && a >= 40;
            if (!dir || (a < arm && !fling)) {
                settleCard(card, line, 260, SWIPE_HOME);
                return;
            }
            const gen = swipeGen.get(line), still = stillMotion();
            line.dataset.swipe = dir > 0 ? "right" : "left";
            line.dataset.swipeArmed = "";
            if (dir > 0) {
                line.dataset.swipeDone = "";
                if (still)
                    clearCard(card, line);
                else
                    settleCard(card, line, 300, "cubic-bezier(.34,1.4,.64,1)", true);
                void toggle(t);
                return;
            }
            if (still) {
                clearCard(card, line);
                void remove(t);
                return;
            }
            const away = Math.round(Math.max(90, Math.min(170, (sw.w + 16 - a) / Math.max(0.9, Math.abs(sw.vx)))));
            card.style.transition = `transform ${away}ms cubic-bezier(.4,0,1,1)`;
            card.style.transform = `translate3d(${-(sw.w + 16)}px,0,0)`;
            window.setTimeout(() => {
                if (swipeGen.get(line) !== gen)
                    return;
                line.style.height = `${line.offsetHeight}px`;
                line.style.overflow = "hidden";
                void line.offsetHeight;
                line.style.transition = "height 220ms cubic-bezier(.2,.8,.2,1), margin 220ms cubic-bezier(.2,.8,.2,1), opacity 220ms ease";
                line.style.height = "0px";
                line.style.marginTop = "0px";
                line.style.marginBottom = "0px";
                line.style.opacity = "0";
                window.setTimeout(() => {
                    if (swipeGen.get(line) !== gen)
                        return;
                    void remove(t);
                    window.setTimeout(() => {
                        if (line.isConnected && swipeGen.get(line) === gen)
                            clearCard(card, line);
                    }, 400);
                }, 230);
            }, away);
            return;
        }
        const armed = sw.el.dataset.swipe;
        sw.el.style.transform = "";
        delete sw.el.dataset.swipe;
        delete sw.el.dataset.swipeDir;
        markLegacySwipe(sw.el);
        if (sw.axis !== "x" || !armed)
            return;
        if (armed === "tick")
            void toggle(t);
        else
            void remove(t);
    }, [toggle, remove]);
    const toggleStep = (id: string) => {
        if (!todo)
            setUnder(u => u === id ? null : id);
        else if (stepAdd === id)
            setStepAdd(null);
        else
            openStepAdd(id);
    };
    const row = (t: Item, depth = 0, parentLane?: string, archived = false): ReactNode => {
        const lane = parentLane ?? placementKey(placementOf(t));
        const done = isDone(t);
        const late = dueOn && !done && t.dueAt !== null && t.dueAt < nowS;
        const mine = archived ? archiveChildren.get(t.id) ?? [] : kids.get(t.id) ?? [];
        const waiting = hasFeature(opts, "dependencies") ? (t.blockedBy ?? [])
            .map(id => ({ id, task: all.find(candidate => candidate.id === id) }))
            .filter(dependency => !dependency.task || !isDone(dependency.task)) : [];
        const peers = reorderOn ? (todo
            ? (depth ? kids.get(t.parentId!) ?? [] : shown).filter(x => x.parentId === t.parentId && (depth || placementKey(placementOf(x)) === lane))
            : shown.filter(x => (view === 'board' || isDone(x) === done) && (!prioOn || (x.priority ?? 0) === (t.priority ?? 0)) && (!grid || placementKey(placementOf(x)) === lane) && (!sections || listSection(sections, x.section) === listSection(sections, t.section)))) : [];
        const peerIndex = peers.findIndex(x => x.id === t.id);
        const metaVisible = todo && !!((hasFeature(opts, "tags") && t.tags?.length) ||
            (hasFeature(opts, "schedule") && t.scheduledAt) || (hasFeature(opts, "assign") && t.assignee) ||
            (hasFeature(opts, "dependencies") && t.blockedBy?.length) || (reset && t.nextAt) || (hasFeature(opts, "notes") && t.notes));
        const expandedChildren = todo && depth < TODO_MAX_DEPTH - 1 && (stepsOn || parentsWithSteps.size > 0) && !collapsed.has(t.id);
        const getMoveActions = () => {
            const moveActions: TodoMoveAction[] = [];
            if (!todo && canEdit && reorderOn && !depth) {
                const busy = rowWrites.current.has(t.id) || reorderBusy.current || t.id.startsWith("tmp_");
                for (const [label, index, below] of [
                    ["Move up", peerIndex - 1, false], ["Move down", peerIndex + 1, true],
                    ["Move to first", 0, false], ["Move to last", peers.length - 1, true]
                ] as const) {
                    const target = peers[index];
                    moveActions.push({ label, group: "Position", disabled: busy || !target || target.id === t.id,
                        run: () => {
                            if (target)
                                void moveTo(t.id, { id: target.id, below });
                        } });
                }
            }
            if (todo && canEdit && reorderOn) {
                const busy = rowWrites.current.has(t.id) || reorderBusy.current || t.id.startsWith("tmp_");
                for (const [label, index, below] of [
                    ["Move up", peerIndex - 1, false], ["Move down", peerIndex + 1, true],
                    ["Move to first", 0, false], ["Move to last", peers.length - 1, true]
                ] as const) {
                    const target = peers[index];
                    moveActions.push({ label, group: "Position", disabled: busy || !target || target.id === t.id,
                        run: () => {
                            if (target)
                                void moveTo(t.id, { id: target.id, below });
                        } });
                }
                const owner = depth ? todoRoot(all, t.id) : undefined;
                if (depth)
                    moveActions.push({ label: "Make standalone", group: "Task level", disabled: busy, run: () => {
                            void moveTo(t.id, { id: owner?.id ?? "", below: !!owner, parentId: null, placement: placementOf(owner ?? t) });
                        } });
                if (hasFeature(opts, "subtasks") || depth || parentsWithSteps.size) {
                    for (const parent of parentTasks.filter(x => x.id !== t.id)) {
                        moveActions.push({ key: `parent:${parent.id}`, label: parent.text, group: "Move under task", disabled: busy || parent.id === t.parentId || !!todoParentError(all, t.id, parent.id), run: () => {
                                const last = all.filter(x => x.parentId === parent.id && x.id !== t.id).sort((a, b) => a.position - b.position).at(-1);
                                void moveTo(t.id, { id: last?.id ?? "", below: !!last, parentId: parent.id });
                            } });
                    }
                }
                if (!depth) {
                    const placements = grid ? gridRows!.flatMap(day => grid.cols.map(slot => ({ label: `${day} · ${slot}`, placement: { day, slot } as TreePlacement })))
                        : (sections ?? []).map(section => ({ label: section, placement: { section } as TreePlacement }));
                    for (const destination of placements)
                        moveActions.push({ label: destination.label, group: grid ? "Cell" : "Column",
                            disabled: busy || placementKey(destination.placement) === lane, run: () => {
                                const target = shown.filter(x => x.id !== t.id && placementKey(placementOf(x)) === placementKey(destination.placement)).at(-1);
                                void moveTo(t.id, { id: target?.id ?? "", below: !!target, placement: destination.placement });
                            } });
                }
                const mountedDestinations = treeDrag.destinations("todo");
                for (const destination of mountedDestinations)
                    moveActions.push({ label: destination.name, group: "Another To-do", disabled: busy, run: () => {
                            const target = [destination.root, ...destination.root.querySelectorAll<HTMLElement>('[data-list-lane]')].find(el => el.hasAttribute('data-list-lane') && !el.dataset.listParent) ?? destination.root;
                            void transferTo(t.id, { id: "", below: false, parentId: null, placement: JSON.parse(target.dataset.placement ?? '{}') }, destination).catch(error => setErr(error instanceof Error ? error.message : 'Could not move this task.'));
                        } });
                for (const destination of knownTools().filter(tool => tool.kind === "todo" && tool.id !== loadedTool?.id && !mountedDestinations.some(peer => peer.id === tool.id))) {
                    moveActions.push({ label: destination.name, group: "Another To-do", disabled: busy, run: () => {
                            const account = listAccount();
                            void (async () => {
                                const read = await dragAct({ do: "read", tool: "todo", in: destination.id, data: {} });
                                if (listAccount() !== account)
                                    return;
                                const options = (read.data.tool as {
                                    options?: ToolOptions;
                                } | undefined)?.options ?? {};
                                const view = options.listView ?? "list", cols = hasFeature(options, "sections") || view === "board" ? (options.sections?.length ? options.sections : ["To do", "Doing", "Done"]) : null;
                                const placement: TreePlacement = view === "grid" ? gridCell(options.grid ?? DEFAULT_GRID, undefined, undefined) : cols ? { section: listSection(cols, undefined) } : {};
                                const refreshDestination = () => notifyList(listKey("todo", destination.id));
                                await transferTo(t.id, { id: "", below: false, parentId: null, placement }, { id: destination.id, name: destination.name, kind: "todo",
                                    valid: () => listAccount() === account, hold: () => { }, release: () => { }, refresh: refreshDestination, paint: () => { }, remove: () => { } });
                            })().catch(error => setErr(error instanceof Error ? error.message : 'Could not move this task.'));
                        } });
                }
            }
            return moveActions;
        };
        return (<div key={t.id} data-id={t.id} data-request={t.clientRequestId ?? (t.id.startsWith("tmp_") ? t.id.replace(/^tmp_(o_)?/, "") : undefined)} data-list-row="" data-parent={t.parentId ?? ""} data-list-depth={depth} data-list-children={todo ? parentsWithSteps.has(t.id) ? "true" : "false" : undefined} data-lane={lane} data-section={sections ? listSection(sections, t.section) : ""} data-rank={`${view === 'board' ? '' : done}:${prioOn ? t.priority ?? 0 : ''}`} style={depth ? ({ "--wt-depth": depth } as React.CSSProperties) : undefined} className={`${depth ? "wt-sub" : "wt-line"}${todo && mine.length ? " todo-task-group" : ""}`} data-expanded-children={expandedChildren || undefined} data-row-meta={metaVisible || undefined} data-selected={selecting && selected.has(t.id) || undefined} data-archived={archived || undefined} onPointerDown={e => {
                const hit = e.target as Element;
                if (hit.closest('[data-list-row]') !== e.currentTarget || hit.closest('.wt-editor'))
                    return;
                if (bulkLock.current || selecting || archived || !canEdit)
                    return;
                treeDrag.drag(e, t.id);
            }} onClickCapture={e => {
                if (bulkLock.current || treeDrag.consumeClick()) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }} onClick={selecting ? e => {
                const hit = e.target as Element;
                if (hit.closest('[data-list-row]') !== e.currentTarget || hit.closest('button,a,input,select,textarea,summary,[role=button],label'))
                    return;
                e.preventDefault();
                toggleSelected(t.id);
            } : undefined}>
      
      {todo && canEdit && view === "list" && <>
        <span className="wt-swipe-plate" data-side="done" aria-hidden="true"><span className="wt-swipe-act"><WIcon d={done ? CHROME.undo : CHROME.check}/>{done ? "Undo" : "Done"}</span></span>
        <span className="wt-swipe-plate" data-side="remove" aria-hidden="true"><span className="wt-swipe-act"><WIcon d={CHROME.trash}/>Remove</span></span>
      </>}
      <div className="wt-row-main" role="group" aria-label={t.text} tabIndex={canEdit && (selecting || reorderOn && (todo || !depth)) ? 0 : undefined} aria-keyshortcuts={reorderOn && canEdit ? todo ? "Space Enter ArrowUp ArrowDown ArrowLeft ArrowRight Escape" : "Space Enter ArrowUp ArrowDown Escape Alt+ArrowUp Alt+ArrowDown" : undefined} onKeyDown={canEdit && (selecting || reorderOn && (todo || !depth)) ? e => {
                if (e.target !== e.currentTarget)
                    return;
                if (selecting) {
                    if (e.key === " " || e.key === "Enter") {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleSelected(t.id);
                    }
                    if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelecting(false);
                        setSelected(new Set());
                    }
                    return;
                }
                if (archived || bulkLock.current)
                    return;
                if (todo || e.key === " " || e.key === "Enter") {
                    treeDrag.keyGrab(e, t.id);
                    return;
                }
                if (e.key === "Escape") {
                    treeDrag.cancel();
                    return;
                }
                if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key))
                    return;
                e.preventDefault();
                e.stopPropagation();
                if (treeDrag.session.current)
                    return;
                const peers = shown.filter(x => (view === "board" || isDone(x) === done) && (!prioOn || (x.priority ?? 0) === (t.priority ?? 0)) && (!grid || placementKey(placementOf(x)) === lane) && (!sections || listSection(sections, x.section) === listSection(sections, t.section)));
                const below = e.key === "ArrowDown", target = peers[peers.findIndex(x => x.id === t.id) + (below ? 1 : -1)];
                if (target)
                    void moveTo(t.id, { id: target.id, below });
            } : undefined} onPointerUp={() => swipeEnd(t)} onPointerCancel={cancelSwipe}>
      {todo && canEdit && selecting && <label className="todo-select-item" data-no-drag="" onKeyDown={e => {
                    if (e.key === "Escape" && !bulkLock.current) {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelecting(false);
                        setSelected(new Set());
                    }
                }}>
        <input type="checkbox" checked={selected.has(t.id)} disabled={bulkBusy || !!deferred.job || t.id.startsWith("tmp_")} aria-label={`Select ${t.text}`} onChange={() => toggleSelected(t.id)}/>
        <span aria-hidden="true"><WIcon d={SK.check}/></span>
      </label>}
      <label className={`wt-item${done ? " done" : ""}${late ? " late" : ""}`} onPointerDown={e => swipeStart(e, t)} onPointerMove={swipeMove} onClick={todo ? e => {
                const hit = e.target as Element;
                if (selecting) {
                    e.preventDefault();
                    toggleSelected(t.id);
                    return;
                }
                if (hit.closest("input,.wt-box,button,a,select,textarea,summary,[role=button],[contenteditable=true]"))
                    return;
                e.preventDefault();
                if (hit.closest("[popover]") || Date.now() < swipeClickUntil.current)
                    return;
                openTask(t.id);
            } : undefined}>
        <input type="checkbox" aria-label={t.text} aria-hidden={selecting || undefined} tabIndex={selecting ? -1 : undefined} checked={done} disabled={!canEdit || selecting || bulkBusy || !!deferred.job || t.id.startsWith("tmp_")} onChange={() => toggle(t)}/>
        <span className="wt-box" aria-hidden="true"><WIcon d="M4 12l5 5L20 6"/></span>
        
        <span className="wt-text">{t.text}</span>
        <span className="wt-row-actions">
        {local_3e860f41a5ea && (() => {
                const who = whoIs((done ? t.doneBy : null) ?? t.by ?? ownerId);
                return who ? <span className="wt-by" title={`${done && t.doneBy ? "Ticked by" : "Added by"} ${who.name}`}>{who.initial}</span> : null;
            })()}
        {todo && !selecting && prioOn && <TodoPriority title={t.text} value={t.priority} disabled={!canEdit || rowWrites.current.has(t.id)} onChange={priority => { void patch(t, { priority }, { priority: priority ?? "none" }, "set priority"); }}/>}
        {!todo && prioOn && canEdit && (<span className={`wt-prio${t.priority ? ` p${t.priority}` : ""}`} role="button" tabIndex={0} aria-label={`Change priority for ${t.text}`} onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        void cyclePrio(t);
                    }
                }} title={t.priority ? `${PRIORITIES.find((p) => p.n === t.priority)?.name} — click to change` : "Set a priority"} onPointerDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); cyclePrio(t); }}><WIcon d={FLAG}/></span>)}
        {qtyOn && t.qty && <span className="wt-qty">{t.qty}</span>}
        
        {dueOn && t.dueAt !== null && (todo && canEdit && !selecting
                ? <DatePicker value={toYmd(new Date(t.dueAt * 1000))} label={`Deadline for ${t.text}`} className="wt-due-pick" counts={dueDays} onChange={(ymd) => { const dueAt = ymd ? fromDateInput(ymd) : null; void patch(t, { dueAt }, { at: dueAt }, "reschedule that"); }}/>
                : <span className="wt-due">{fmtDue(t.dueAt, isRem)}</span>)}
        {sections && canEdit && !selecting && (<span className="wt-move" role="button" tabIndex={0} title="Move to the next section" aria-label={`Move ${t.text} to next section`} onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        void move(t);
                    }
                }} onPointerDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); move(t); }}>
            <span>{listSection(sections, t.section)}</span><WIcon d="M9 5l7 7-7 7"/>
          </span>)}
        {isRem && t.repeat && <span className="wt-repeat-badge" title={`Repeats ${t.repeat}`}><WIcon d={REPEAT_ICON}/></span>}
        {todo && !selecting && canEdit && <span className="wt-x" role="button" tabIndex={0} aria-label={`Remove ${t.text}`} title="Remove" onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        void remove(t);
                    }
                }} onPointerDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); remove(t); }}><WIcon d={CHROME.close}/></span>}
        </span>
      </label>
      {!todo && canEdit && <>
        <button type="button" className="todo-edit" aria-label={`Edit ${t.text}`} title="Edit item" aria-expanded={editingId === t.id} {...keepKeyboard} onClick={() => setEditingId(editingId === t.id ? null : t.id)}><WIcon d={ICON_EDIT}/></button>
        <TodoRowMenu title={t.text} itemLabel="item" details={[
                    dueOn && t.dueAt !== null ? `Due ${fmtDue(t.dueAt, isRem)}` : "",
                    qtyOn && t.qty ? `Quantity ${t.qty}` : ""
                ].filter(Boolean)} onEdit={() => setEditingId(t.id)} moveActions={reorderOn && !depth ? getMoveActions : undefined} onAddStep={!depth && !isRem ? () => toggleStep(t.id) : undefined} onRemove={() => void remove(t)}/>
      </>}
        {todo && mine.length > 0 && <button type="button" className="todo-subtasks-toggle" aria-label={`${collapsed.has(t.id) ? "Expand" : "Collapse"} subtasks of ${t.text}`} aria-controls={`subtasks-${t.id}`} aria-expanded={!collapsed.has(t.id)} onClick={() => setCollapsed(old => {
                    const next = new Set(old);
                    if (next.has(t.id))
                        next.delete(t.id);
                    else
                        next.add(t.id);
                    return next;
                })}>
          <WIcon d="M9 5l7 7-7 7"/><span className="todo-subtasks-count">{archived ? `${mine.filter(isDone).length}/${mine.length}` : `${stepCounts.get(t.id)?.done ?? 0}/${stepCounts.get(t.id)?.total ?? mine.length}`}</span>
        </button>}
      
      {todo && !selecting && canEdit && stepsOn && depth < TODO_MAX_DEPTH - 1 && <IconBtn icon={SK.plus} className="todo-subtask-add" label={`Add subtask to ${t.text}`} aria-expanded={stepAdd === t.id} onClick={() => stepAdd === t.id ? setStepAdd(null) : openStepAdd(t.id)}/>}
      {todo && !selecting && canEdit && imagesOn && <IconBtn icon={SK.image} className="todo-edit todo-attach" label={`Attach images to ${t.text}`} aria-expanded={attaching === t.id} onClick={() => attachImages(t.id)}/>}
      {todo && !selecting && canEdit && <IconBtn icon={ICON_EDIT} label={`Edit ${t.text}`} className="todo-edit" aria-label={`Edit ${t.text}`} title="Edit" aria-expanded={editingId === t.id} onClick={() => {
                    if (editingId === t.id)
                        setEditingId(null);
                    else
                        openTask(t.id);
                }}/>}
      {todo && !selecting && !isPublicView() && <TodoRowMenu title={t.text} details={[
                    dueOn && t.dueAt !== null ? `Due ${fmtDue(t.dueAt, false)}` : "",
                    qtyOn && t.qty ? `Quantity ${t.qty}` : "",
                    prioOn && t.priority ? `${PRIORITIES.find(p => p.n === t.priority)?.name ?? ""} priority` : ""
                ].filter(Boolean)} onEdit={() => openTask(t.id)} moveActions={todo && !archived && canEdit && reorderOn ? getMoveActions : undefined} priority={t.priority} onPriority={canEdit && prioOn ? () => openTask(t.id) : undefined} onImages={canEdit && imagesOn ? () => attachImages(t.id) : undefined} onAddStep={canEdit && depth < TODO_MAX_DEPTH - 1 && stepsOn ? () => openStepAdd(t.id) : undefined} onRemove={canEdit ? () => void remove(t) : undefined}/>}
      </div>
      {todo && imagesOn && (t.images?.length || attaching === t.id) && loadedTool && <ListImages kind="todo" tool={loadedTool.id} images={t.images} editing={attaching === t.id} onClose={() => setAttaching(null)} onChange={canEdit ? images => patch(t, { images }, { images }, "save these images") : undefined}/>}
      {apiKind === 'todo' && <div className="task-row-meta">

        {hasFeature(opts, 'tags') && (t.tags ?? []).map(tag => <span key={tag}>#{tag}</span>)}
        {hasFeature(opts, 'schedule') && t.scheduledAt && <span>Do {fmtDue(t.scheduledAt, false)}</span>}
        {hasFeature(opts, 'assign') && t.assignee && <span>{whoIs(t.assignee)?.name ?? 'Assigned member'}</span>}
        {hasFeature(opts, 'dependencies') && !!t.blockedBy?.length && (waiting.length ? <details className="todo-dependencies">
          <summary aria-label={`Dependencies for ${t.text}: waiting on ${waiting.length} ${waiting.length === 1 ? "task" : "tasks"}`}>
            <WIcon d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2"/>
            <span>Waiting on {waiting.length} {waiting.length === 1 ? "task" : "tasks"}</span>
            <WIcon d="M9 5l7 7-7 7"/>
          </summary>
          <div><p>Complete these tasks first:</p><ul>{waiting.map(({ id, task }) => <li key={id}>{task?.text ?? "Unavailable task"}</li>)}</ul></div>
        </details> : <span className="todo-dependencies-ready">Dependencies complete</span>)}
        {reset && t.nextAt && <span>Next {fmtDue(t.nextAt, false)}</span>}
        {hasFeature(opts, "notes") && t.notes && <span>Note</span>}
      </div>}
      {editingId === t.id && <ItemEditor key={t.id} noun={noun[0]} dueCounts={dueDays} todo={todo} error={err} item={retryEdit?.id === t.id ? retryEdit : t} base={t} qtyOn={qtyOn} dueOn={dueOn} reminder={isRem} attachments={todo && imagesOn && canEdit && loadedTool ? <ListImages kind="todo" tool={loadedTool.id} images={t.images} editing onChange={images => patch(t, { images }, { images }, "save these images")}/> : undefined} grid={grid} sections={sections} features={apiKind === 'todo' ? opts.features : undefined} defaultRepeat={opts.reset} items={all} readOnly={!canEdit} onRemove={apiKind === 'todo' ? () => void remove(t) : undefined} onAddStep={depth < TODO_MAX_DEPTH - 1 && stepsOn ? () => {
                    setEditingId(null);
                    if (todo)
                        openStepAdd(t.id);
                    else
                        setUnder(t.id);
                } : undefined} onCancel={() => {
                    setEditingId(null);
                    if (todo)
                        Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-list-row]') ?? [])
                            .find(element => element.dataset.id === t.id)?.querySelector<HTMLElement>('.wt-text')?.focus({ preventScroll: true });
                }} onMove={!todo && reorderOn && !depth ? direction => {
                    const target = peers[peerIndex + direction];
                    if (target)
                        void moveTo(t.id, { id: target.id, below: direction === 1 });
                } : undefined} first={peerIndex <= 0} last={peerIndex === peers.length - 1} onSave={async (wire) => saveEdit(t, wire)}/>}
      {todo && depth < TODO_MAX_DEPTH - 1 && (stepsOn || parentsWithSteps.size > 0) ? <>
        <div className="todo-step-list" data-list-lane={stepLaneKey(t.id)} data-list-parent={t.id} data-placement="{}" data-lane-label={`Subtasks of ${t.text}`}>
          <div id={`subtasks-${t.id}`} className="todo-step-children" hidden={collapsed.has(t.id)}>
            {mine.map(k => row(k, depth + 1, stepLaneKey(t.id), archived))}
            {canEdit && stepsOn && (mine.length > 0 || stepAdd === t.id) &&
                    <StepAdd parent={t.text} open={stepAdd === t.id} onOpen={() => openStepAdd(t.id)} onClose={() => setStepAdd(id => id === t.id ? null : id)} onAdd={(text, images, restore) => addText(text, { parent: t, images, restore })} pictures={imagesOn ? { tool: queueTool, guest: isGuest(), onGate: () => openGate("signup", "pictures"), onError: message => setErr(message) } : undefined}/>}
          </div>
        </div>
      </> : !collapsed.has(t.id) && mine.map(k => row(k, depth + 1, lane, archived))}
      </div>);
    };
    const doneCount = all.length - open;
    const again = useMemo(() => {
        if (isRem || dueOn || grid || sections || !qtyOn)
            return [];
        return all.filter((t) => isDone(t) && !t.parentId)
            .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)).slice(0, 4);
    }, [all, isRem, dueOn, grid, sections, isDone, qtyOn]);
    const readding = useRef(new Set<string>());
    const [againBusy, setAgainBusy] = useState<Set<string>>(() => new Set());
    const alreadyActive = (task: Item) => all.some(row => !isDone(row) && row.text.trim().toLocaleLowerCase() === task.text.trim().toLocaleLowerCase());
    const readd = async (task: Item) => {
        if (!canEdit || bulkLock.current || readding.current.has(task.id) || alreadyActive(task))
            return;
        readding.current.add(task.id);
        setAgainBusy(new Set(readding.current));
        const now = Math.floor(Date.now() / 1000);
        const tmp: Item = { id: `tmp_o_${crypto.randomUUID()}`, kind, text: task.text, qty: task.qty, done: false, doneAt: null, parentId: null, createdAt: now, dueAt: null, section: null, day: null, slot: null, priority: null, position: Number.MAX_SAFE_INTEGER };
        const request = { do: "add", tool: apiKind, in: queueTool, data: { items: [{ text: task.text, qty: task.qty }] } };
        try {
            if (!isGuest()) {
                queueListAdd(queueAccount, apiKind, queueTool, request, tmp, undefined, { text: task.text, qty: task.qty });
                revealAdded(tmp.id.slice("tmp_o_".length));
            }
            else {
                begin();
                const result = await act(request);
                done();
                const made = result?.data.items as Item[] | undefined;
                if (!made?.length)
                    throw Error("Could not add that item. Try again.");
                setItems(old => [...(old ?? []), ...made]);
                announce();
                revealAdded(`again:${made[0].id}`, made[0].id);
            }
        }
        catch (error) {
            setErr(error instanceof Error ? error.message : "Could not add that item.");
        }
        finally {
            readding.current.delete(task.id);
            setAgainBusy(new Set(readding.current));
        }
    };
    const prioPicker = prioOn && (<div className="wt-prios" role="radiogroup" aria-label="Priority for the next line">
      {[null, ...PRIORITIES.map((p) => p.n)].map((n) => {
            const on = (prio0 ?? null) === n;
            return (<button key={String(n)} type="button" role="radio" aria-checked={on} className={`wt-f wt-pf${on ? " on" : ""}${n ? ` p${n}` : ""}`} onClick={() => setPrio0(n)}>
            {n ? PRIORITIES.find((p) => p.n === n)!.name : "None"}
          </button>);
        })}
    </div>);
    const sectionPicker = sections && (<div className="wt-secs" role="radiogroup" aria-label="Add to section">
      {sections.map((sec) => {
            const on = (section ?? sections[0]) === sec;
            return <button key={sec} type="button" role="radio" aria-checked={on} className={`wt-f${on ? " on" : ""}`} onClick={() => setSection(sec)}>{sec}</button>;
        })}
    </div>);
    const targetChip = (grid && cell) || under || (todo && sections && section !== null) ? (<div className="wt-target"><span className="wt-target-detail">
      {todo && <WIcon d="M4 12h16M14 6l6 6-6 6"/>}
      <span>{under ? <>Under <b>{all.find(t => t.id === under)?.text ?? "…"}</b></>
            : <>{todo ? "Add to" : "Into"} <b>{grid && cell ? `${cell.day} · ${cell.slot}` : section}</b></>}</span>
      <button type="button" aria-label="Clear add destination" title="Clear add destination" onClick={() => {
            setUnder(null);
            setSection(null);
            if (grid)
                setCell(null);
            addInput.current?.focus();
        }}>
        {todo ? <WIcon d="M6 6l12 12M18 6L6 18"/> : "clear"}
      </button>
    </span></div>) : null;
    const destination = under ? all.find(t => t.id === under)?.text ?? "…" : grid && cell ? `${cell.day} · ${cell.slot}` : section;
    const targetTag = todo && (under || (grid && cell)) ? <span className="wt-target-tag" title={under ? `Adding a subtask under ${destination}` : `Adding to ${destination}`}>
    <span className="wt-target-tag-text"><span className="sr-only">{under ? "Subtask of " : "Adding to "}</span>{under && <WIcon d="M6 4v9a3 3 0 0 0 3 3h9M15 12l3 4-3 4"/>}{destination}</span>
    <button type="button" aria-label="Clear add destination" title="Clear" onClick={() => {
            setUnder(null);
            setSection(null);
            if (grid)
                setCell(null);
            addInput.current?.focus();
        }}><WIcon d="M6 6l12 12M18 6L6 18"/></button>
  </span> : null;
    const heardWeekly = todo && !under ? everyWeekday(draft) : null;
    const heard = !dueOn ? null : heardWeekly ? (opts.features ?? []).includes("routine") ? parseWhen(`${heardWeekly.text} ${heardWeekly.word}`, new Date(), isRem) : null : parseWhen(draft, new Date(), isRem);
    const textRow = (<div className="wt-row wt-text-row">
      <WIcon d={ICON_PLUS}/>
      {composeOpen && targetTag}
      <input ref={addInput} className="wt-input" value={draft} maxLength={TEXT_MAX} placeholder={copy.placeholder} aria-label={copy.label} onChange={(e) => setDraft(e.target.value)}/>
      {composeOpen && qtyOn && <input className="wt-qtyin" value={qty} maxLength={QTY_MAX} placeholder="qty" aria-label="Quantity" onChange={(e) => setQty(e.target.value)}/>}
      
      {composeOpen && heard && <span className="wt-heard" title={`Understood “${heard.phrase}”`}>{fmtDue(heard.at, isRem || /\d/.test(heard.phrase))}</span>}
      <button type="submit" className="wt-f on" disabled={!draft.trim()}>Add</button>
    </div>);
    const composing = composeOpen;
    const composeShown = composing || folding;
    const calendarItems = useMemo(() => all.filter(t => !archivedIds.has(t.id) && matching.has(t.id) && passes(t)), [all, matching, passes, archivedIds]);
    const dueDays = useMemo(() => {
        const counts = new Map<string, number>();
        for (const t of items ?? [])
            if (t.dueAt) {
                const k = toYmd(new Date(t.dueAt * 1000));
                counts.set(k, (counts.get(k) ?? 0) + 1);
            }
        return counts;
    }, [items]);
    const cancelCompose = () => { setDraftImages([]); setDraft(""); setQty(""); setUnder(null); closeCompose(); addInput.current?.blur(); };
    const laneTarget = sections ? (section && sections.includes(section) ? section : sections[0]) : null;
    const composerPlaceholder = todo && view === "board" && laneTarget && !under && sections && sections.length > 1
        ? `Add ${articleOf(noun[0])} ${noun[0]} to ${laneTarget}…` : copy.placeholder;
    const composePictures = (files: readonly File[]) => {
        if (!files.length)
            return;
        if (isGuest()) {
            openGate("signup", "pictures");
            return;
        }
        if (!queueTool) {
            setErr("Open this list online before attaching an image.");
            return;
        }
        composeImages.current?.upload(files);
    };
    const canAttach = imagesOn && canEdit && !under;
    const composer = (<KeyboardAwareComposer ref={composeBox} className="todo-compose" data-compose-bar={composeShown && (!!sections && !grid || prioOn || dueOn || qtyOn || !!targetTag || !!heard) || undefined} data-bar-glass={pilotList ? "" : undefined} data-alert-above="" data-open={composing || undefined} data-folding={!composing && folding || undefined} onSubmit={(e) => {
            e.preventDefault();
            if (!imagesBusy)
                add();
        }} onComposingChange={open => {
            if (open) {
                window.clearTimeout(foldTimer.current);
                setFolding(false);
                setComposeOpen(true);
            }
            else
                closeCompose();
        }} onKeyDown={(e) => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                cancelCompose();
            }
        }} onPaste={canAttach ? (e) => {
            const files = clipboardPictures(e.clipboardData);
            if (!files.length)
                return;
            e.preventDefault();
            composePictures(files);
        } : undefined} onDragOver={canAttach ? (e) => {
            if ([...e.dataTransfer.types].includes("Files")) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
            }
        } : undefined} onDrop={canAttach ? (e) => {
            if (!e.dataTransfer.files.length)
                return;
            e.preventDefault();
            composePictures([...e.dataTransfer.files]);
        } : undefined}>
      {canAttach && <ListImages ref={composeImages} compact kind="todo" tool={queueTool} images={draftImages} editing onBusy={setImagesBusy} onChange={images => { setDraftImages(images); return true; }}/>}
      {canAttach && <input ref={composeFile} type="file" accept={PICTURE_ACCEPT} multiple hidden onChange={e => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                composePictures(files);
                if (!document.documentElement.hasAttribute("data-ws-touch"))
                    addInput.current?.focus({ preventScroll: true });
            }}/>}
      {consent.card}
      <div className="todo-compose-main">
        <WIcon d={ICON_PLUS}/>
        <label className="todo-compose-field"><input ref={addInput} className="wt-input" value={draft} maxLength={TEXT_MAX} placeholder={composerPlaceholder} aria-label={copy.label} onChange={(e) => setDraft(e.target.value)}/></label>
        
        {todo && canEdit && <div className="todo-compose-mic" {...keepKeyboard}>
          {null}
        </div>}
        {(composeShown || !!draft.trim()) && <div className="todo-compose-actions">
          {canAttach && composeShown && <IconBtn icon={SK.image} className="todo-compose-attach" label="Attach images" {...keepKeyboard} disabled={imagesBusy || draftImages.length >= LIST_IMAGES_MAX} onClick={() => {
                    if (isGuest()) {
                        openGate("signup", "pictures");
                        return;
                    }
                    composeFile.current?.click();
                }}/>}
          {composeShown && <IconBtn icon={SK.close} className="todo-compose-cancel" label="Cancel" onClick={cancelCompose}/>}
          
          <Btn tone="primary" type="submit" className="todo-compose-add" aria-label={under ? "Add subtask" : `Add ${noun[0]}`} disabled={!draft.trim() || bulkBusy || !!deferred.job || imagesBusy}>Add<span className="todo-compose-action-detail">{under ? " subtask" : ` ${noun[0]}`}</span></Btn>
        </div>}
      </div>
      {composeShown && (!!sections && !grid || prioOn || dueOn || qtyOn || !!targetTag || !!heard) && <div className="todo-compose-bar"><div className="todo-compose-chips">
        {targetTag}
        {heard && <span className="wt-heard" title={`Understood “${heard.phrase}”`}>{fmtDue(heard.at, /\d/.test(heard.phrase))}</span>}
        
        {sections && !grid && <label className="todo-chip todo-chip-lane" title={view === "board" ? "Column" : "Section"}>
          <WIcon d="M4 5h4v14H4zM10 5h4v10h-4zM16 5h4v7h-4z"/>
          <select aria-label={view === "board" ? "Add to column" : "Add to section"} value={laneTarget ?? sections[0]} onChange={(e) => setSection(e.target.value)}>
            {sections.map((sec) => <option key={sec} value={sec}>{sec}</option>)}
          </select>
          {sections.length > 1 && <WIcon d={CHROME.chevron} className="todo-chip-chevron"/>}
        </label>}
        {prioOn && <label className="todo-chip" data-set={prio0 ? "" : undefined} title="Priority">
          <WIcon d="M5 21V4m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0Z" className={`todo-priority-symbol p${prio0 ?? 0}`}/>
          <select aria-label="Priority" value={String(prio0 ?? 0)} onChange={(e) => setPrio0(Number(e.target.value) || null)}>
            <option value="0">Priority</option>
            {PRIORITIES.map((p) => <option key={p.n} value={String(p.n)}>{p.name}</option>)}
          </select>
        </label>}
        {dueOn && <DatePicker value={day} onChange={setDay} label="Deadline" placeholder="Date" className="todo-chip" counts={dueDays} refocus={addInput}/>}
        {qtyOn && <label className="todo-chip" data-set={qty ? "" : undefined} title="Amount">
          <span aria-hidden="true" className="todo-chip-mark">#</span>
          <input className="todo-chip-qty" value={qty} maxLength={QTY_MAX} placeholder="Amount" aria-label="Amount" onChange={(e) => setQty(e.target.value)}/>
        </label>}
      </div></div>}
    </KeyboardAwareComposer>);
    const addToLane = (sec: string) => {
        setUnder(null);
        setSection(sec);
        setFilter("all");
        setQuery("");
        setTagFilter("");
        addInput.current?.focus();
    };
    const laneAddPress = {
        onPointerDown: keepKeyboard.onPointerDown,
        onMouseDown: (e: {
            preventDefault(): void;
        }) => {
            if (document.activeElement === addInput.current)
                e.preventDefault();
            else
                keepKeyboard.onMouseDown(e);
        },
    };
    const emptyLane = (sec: string) => <div className="todo-empty-lane">
    <span className="todo-empty-idle">{query.trim() || tagFilter || filter !== "all" ? `No matching ${noun[1]}` : `No ${noun[1]} yet`}</span>
    <span className="list-empty-drag">Drop {articleOf(noun[0])} {noun[0]} here</span>
    {canEdit && <Btn tone="ghost" icon={SK.plus} aria-label={`Add ${noun[0]} to ${sec}`} {...laneAddPress} onClick={() => addToLane(sec)}>Add {noun[0]}</Btn>}
  </div>;
    const completedFold = (key: string, label: string) => {
        const entry = archiveVisible ? archivedBySection.get(key) : undefined;
        if (!entry?.roots.length)
            return null;
        const open = foldOpen(key), id = `${completedId}-${key}`;
        return <section className="todo-completed" data-in-section={key ? "" : undefined} aria-label={key ? `Completed in ${label}` : "Completed tasks"}>
      <div className="todo-completed-head">
        <Btn tone="ghost" icon={open ? SK.down : SK.right} aria-expanded={open} aria-controls={id} onClick={() => {
                if (filter === "done") {
                    setFilter("all");
                    setCompletedOpen(new Set([...archivedBySection.keys()].filter(other => other !== key)));
                    return;
                }
                setCompletedOpen(old => {
                    const next = new Set(old);
                    if (next.has(key))
                        next.delete(key);
                    else
                        next.add(key);
                    return next;
                });
            }}>Completed ({entry.count})</Btn>
        {canEdit && <Btn tone="ghost" title={key ? `Remove the completed tasks in ${label} and their completed subtasks` : "Remove these completed tasks and their completed subtasks"} disabled={bulkBusy || !!deferred.job} onClick={() => deleteMany(entry.roots)}>{key ? "Clear" : "Clear completed"}</Btn>}
      </div>
      <div id={id} className="todo-completed-rows" hidden={!open}>{open && entry.roots.map(task => row(task, 0, undefined, true))}</div>
    </section>;
    };
    const laneEmpty = (sec: string) => filter !== "done" ? emptyLane(sec)
        : archiveVisible && archivedBySection.get(sec)?.roots.length ? null
            : <div className="todo-empty-lane"><span className="todo-empty-idle">Nothing done yet</span></div>;
    const laneCount = (sec: string, open: number) => filter === "done" && archiveVisible ? open + (archivedBySection.get(sec)?.count ?? 0) : open;
    const laneAdd = (sec: string) => canEdit && !selecting ? <div className="todo-lane-add">
    <Btn tone="ghost" icon={SK.plus} aria-label={`Add ${noun[0]} to ${sec}`} {...laneAddPress} onClick={() => addToLane(sec)}>Add {noun[0]}</Btn>
  </div> : null;
    const closeSearch = () => {
        setSearchOpen(false);
        setQuery("");
        if (!mobileHeader)
            setTagFilter("");
        searchToggle.current?.focus({ preventScroll: true });
    };
    const restoreRefused = (value: RefusedDraft) => {
        if (queueDraft.current.trim() || qty.trim() || draftImages.length)
            return;
        const job = refusedJobs.current.get(value.id);
        if (job && !takeListRejection(job)) {
            setErr("This saved input changed in another tab. Reopen the list to recover it.");
            return;
        }
        refusedJobs.current.delete(value.id);
        queueDraft.current = value.text;
        setDraft(value.text);
        setQty(value.qty);
        setDraftImages(value.images);
        setRefusedDrafts(old => old.filter(row => row.id !== value.id));
        addInput.current?.focus();
    };
    const selectionIds = useMemo(() => {
        const ids = new Set<string>();
        const visit = (task: Item) => {
            if (ids.has(task.id))
                return;
            if (!task.id.startsWith("tmp_"))
                ids.add(task.id);
            for (const child of kids.get(task.id) ?? [])
                if (!collapsed.has(task.id))
                    visit(child);
        };
        if (view === "calendar") {
            for (const task of calendarItems)
                if (!task.id.startsWith("tmp_"))
                    ids.add(task.id);
        }
        else
            for (const task of shown)
                visit(task);
        if (archiveVisible)
            for (const [key, entry] of archivedBySection)
                if (foldOpen(key)) {
                    const add = (task: Item) => {
                        if (!task.id.startsWith("tmp_"))
                            ids.add(task.id);
                        for (const child of archiveChildren.get(task.id) ?? [])
                            add(child);
                    };
                    for (const root of entry.roots)
                        add(root);
                }
        return ids;
    }, [view, calendarItems, shown, kids, collapsed, archiveVisible, archivedBySection, archiveChildren, filter, completedOpen]);
    const allVisibleSelected = selectionIds.size > 0 && [...selectionIds].every(id => selected.has(id));
    const selectionBar = todo && canEdit && selecting && <section className="todo-selection" data-bar-glass={pilotList ? "" : undefined} aria-label="Selected task actions" aria-busy={bulkBusy || !!deferred.job} onKeyDown={e => {
            if (e.key === "Escape" && !bulkLock.current) {
                e.preventDefault();
                e.stopPropagation();
                setSelecting(false);
                setSelected(new Set());
            }
        }}>
    <div className="todo-selection-head">
      <span role="status" aria-live="polite">{selected.size} selected</span>
      <Btn tone="ghost" disabled={bulkBusy || !!deferred.job || !selectionIds.size} onClick={() => setSelected(old => {
            const next = new Set(old);
            for (const id of selectionIds) {
                if (allVisibleSelected)
                    next.delete(id);
                else
                    next.add(id);
            }
            return next;
        })}>{allVisibleSelected ? "Deselect visible" : "Select visible"}</Btn>
      <IconBtn icon={SK.close} label="Finish selecting" disabled={bulkBusy || !!deferred.job} onClick={() => { setSelecting(false); setSelected(new Set()); setBulkMessage(""); }}/>
    </div>
    <div className="todo-bulk-actions">
      <Btn icon={SK.check} disabled={!selected.size || bulkBusy || !!deferred.job} onClick={() => void applySelection("complete")}>Complete</Btn>
      {sections && <div className="todo-bulk-field"><label className="ws-select"><select aria-label="Move selected tasks to section" value={bulkSection} disabled={bulkBusy || !!deferred.job} onChange={e => setBulkSection(e.target.value)}><option value="">Move to section</option>{sections.map(section => <option key={section}>{section}</option>)}</select><WIcon d={CHROME.chevron}/></label><Btn disabled={!selected.size || !bulkSection || bulkBusy || !!deferred.job} onClick={() => void applySelection("section")}>Move</Btn></div>}
      {dueOn && <div className="todo-bulk-field"><DatePicker value={bulkDate} label="Date for selected tasks" placeholder="Set date" onChange={setBulkDate}/><Btn disabled={!selected.size || bulkBusy || !!deferred.job} onClick={() => void applySelection("date")}>{bulkDate ? "Apply date" : "Clear dates"}</Btn></div>}
      <Btn tone="danger" icon={SK.trash} disabled={!selected.size || bulkBusy || !!deferred.job} onClick={() => deleteMany(all.filter(row => selected.has(row.id)))}>Delete</Btn>
    </div>
    {bulkMessage && <p className="todo-bulk-status" role="status">{bulkMessage}</p>}
  </section>;
    const copyEntireList = async () => {
        try {
            await navigator.clipboard.writeText(copyListText(loadedTool?.name ?? widgetLabel(wkey, "To-do"), all, isDone, { due: dueOn, priority: prioOn, qty: qtyOn, sections: !!sections, tags: hasFeature(opts, "tags"), notes: hasFeature(opts, "notes"), images: imagesOn }));
            setCopyStatus("Copied");
        }
        catch {
            setCopyStatus("Could not copy. Try again.");
        }
    };
    const exportCsv = () => downloadText(`${apiKind}-items.csv`, csvText([
        ["Item", "Completed", "Quantity", "Due", "Section", "Day", "Slot", "Priority", "Parent", "Notes", "Links", "Tags", "Do on", "Remind at", "Assignee", "Dependencies", "Repeat", "Completions"],
        ...all.map(item => [item.text, isDone(item) ? "Yes" : "No", item.qty, csvTime(item.dueAt), item.section, item.day, item.slot, item.priority, all.find(parent => parent.id === item.parentId)?.text, item.notes, item.links?.join(" | "), item.tags?.join(", "), csvTime(item.scheduledAt), csvTime(item.remindAt), item.assignee, item.blockedBy?.join(", "), item.recurrence ? JSON.stringify(item.recurrence) : "", item.completionCount])
    ]), "text/csv;charset=utf-8");
    const plannerItems: ToolMoreItem[] = apiKind === "planner" ? (["history", "stats"] as const).map(id => ({
        label: id === "history" ? "History" : "Stats", icon: CHROME[id], checked: page === id,
        onSelect: () => setPage(page === id ? "main" : id),
    })) : [];
    const mobileFilters = <div className="tf-mobile-filter" data-filter={filter} role="group" aria-label="Filter">
    {FILTERS.map(f => <button key={f.key} type="button" data-view-control data-filter={f.key} aria-pressed={filter === f.key} {...keepKeyboard} aria-label={f.key === "active" ? `Active, ${open} ${copy.left(open, all.length).endsWith("to buy") ? "to buy" : "left"}` : f.name} onClick={() => setFilter(f.key)}>{f.name}{f.key === "active" && <small>{open}</small>}</button>)}
  </div>;
    const smartFilters: {
        key: Filter;
        label: string;
    }[] = [
        ...((dueOn || hasFeature(opts, "schedule")) ? [{ key: "today" as const, label: "Today" }, { key: "upcoming" as const, label: "Upcoming" }, { key: "overdue" as const, label: "Overdue" }] : []),
        ...(hasFeature(opts, "dependencies") ? [{ key: "blocked" as const, label: "Blocked" }] : [])
    ];
    const chooseView = (next: ListView) => {
        if (shownView === next)
            return;
        setViewPending(next);
        setUnder(null);
        setCell(null);
        setSection(null);
        startTransition(() => { void configure({ listView: next, ...(next === "board" && !opts.sections?.length ? { sections: BOARD_SECTIONS } : {}) }); });
    };
    const mobileItems: ToolMoreItem[] = [
        { label: "Search", icon: CHROME.search, onSelect: () => setSearchOpen(true) },
        ...(todo && canConfigure && !widget?.mobile ? [{ label: "View", disabled: bulkBusy || !!deferred.job, submenu: VIEW_CHOICES.filter(choice => todoViews(view).includes(choice.id)).map(choice => ({
                    label: choice.name, icon: choice.icon, checked: shownView === choice.id, onSelect: () => chooseView(choice.id),
                })) }] : []),
        ...(todo && canEdit ? [{ label: selecting ? "Finish selecting" : "Select tasks", icon: CHROME.check, disabled: bulkBusy || !!deferred.job, onSelect: () => { setSelecting(!selecting); setSelected(new Set()); setBulkMessage(""); } }] : []),
        ...(todo && (dueOn || prioOn) ? [{ label: "Sort", icon: CHROME.arrowDown, submenu: [
                    { label: "Your order", checked: taskSort === "manual", onSelect: () => setTaskSort("manual") },
                    ...(dueOn ? [{ label: "Deadline", checked: taskSort === "due", onSelect: () => setTaskSort("due") }] : []),
                    ...(prioOn ? [{ label: "Priority", checked: taskSort === "priority", onSelect: () => setTaskSort("priority") }] : [])
                ] }] : []),
        ...(todo && smartFilters.length ? [{ label: "Filters", icon: CHROME.sliders, submenu: smartFilters.map(f => ({
                    label: f.label, checked: filter === f.key, onSelect: () => setFilter(f.key),
                })) }] : []),
        ...(todo && hasFeature(opts, "tags") ? [{ label: "Tag", icon: "M3 4h8l10 10-7 7L3 10V4zM7.5 7.5h.01", submenu: [
                    { label: "All tags", checked: tagFilter === "", onSelect: () => setTagFilter("") },
                    ...[...new Set(all.flatMap(t => t.tags ?? []))].sort().map(tag => ({ label: tag, checked: tagFilter === tag, onSelect: () => setTagFilter(tag) }))
                ] }] : []),
        ...(todo && parentsWithSteps.size ? [{ label: allSubtasksCollapsed ? "Expand all subtasks" : "Collapse all subtasks", icon: "M7 6l5 5 5-5M7 13l5 5 5-5", onSelect: () => setCollapsed(allSubtasksCollapsed ? new Set() : new Set(parentsWithSteps)) }] : []),
        ...(todo ? [{ label: copyStatus === "Copied" ? "Copied" : "Copy list", icon: CHROME.copy, onSelect: () => void copyEntireList() }] : []),
        { label: "Export CSV", icon: CHROME.download, disabled: !all.length, onSelect: exportCsv },
        ...plannerItems
    ];
    const toolbar = todo ? <div className="todo-toolbar stu" onKeyDown={radioKeys}>
    
    {canConfigure && <div className="todo-views" data-view-control><Modes label="To-do view" value={shownView} options={VIEW_CHOICES.filter(choice => todoViews(view).includes(choice.id)).map(choice => ({ value: choice.id, label: choice.name, icon: choice.icon }))} disabled={bulkBusy || !!deferred.job} onChange={chooseView}/></div>}
    {canEdit && <Btn tone="ghost" aria-pressed={selecting} data-view-control disabled={bulkBusy || !!deferred.job} onClick={() => { setSelecting(!selecting); setSelected(new Set()); setBulkMessage(""); }}>Select</Btn>}
    <button ref={searchToggle} data-view-control type="button" className="stu-icon todo-search-toggle" aria-label={searchOpen ? "Close task search" : "Search tasks"} title={searchOpen ? "Close search" : "Search and filter tasks"} aria-expanded={searchOpen} aria-controls={searchOpen ? searchId : undefined} onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}>
      <SkIcon d="M21 21l-5-5M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14"/>
    </button>
  </div> : undefined;
    const plannerIcons = apiKind === "planner" ? <>{(["history", "stats"] as const).map((id) => {
            const name = id === "history" ? "History" : "Stats";
            return <button key={id} type="button" data-view-control className="tf-tool" data-page-icon={id} aria-pressed={page === id} aria-label={name} title={page === id ? `Close ${name.toLowerCase()}` : name} onClick={() => setPage(page === id ? "main" : id)}><WIcon d={CHROME[id]}/></button>;
        })}</> : undefined;
    if (apiKind === "planner" && page !== "main")
        return (<ToolFrame kind={apiKind} toolId={toolId} aside={plannerIcons} mobileItems={[...plannerItems, { label: "Range", submenu: (["7d", "30d", "90d", "365d"] as const).map(id => ({
                        label: id === "365d" ? "Last year" : `Last ${id.slice(0, -1)} days`, checked: planRange === id, onSelect: () => setPlanRange(id),
                    })) }]} onBack={() => setPage("main")} onHome={() => setPage("main")} settings={<Setup opts={opts} view={view} todo={false} onChange={configure}/>}>
      
      <div className="pn-pages pn-tk" key={page}>
        {items ? <Suspense fallback={<PanelLoader name="this list" delay/>}>
          <ListPlannerPages fixedRange={mobileHeader} page={page} items={all} opts={opts} sections={sections} range={planRange} onRange={setPlanRange}/>
        </Suspense> : <PanelLoader name="this list" delay/>}
      </div>
    </ToolFrame>);
    if (items === null)
        return <ToolFrame kind={apiKind} toolId={toolId} settings={isRem ? undefined : <PanelLoader name="its settings" delay/>}>
    <PanelLoader name={widgetLabel(wkey, "this list")} delay/>
  </ToolFrame>;
    return (<ToolFrame kind={apiKind} toolId={toolId} listLayout todoViews={todo && canConfigure} calendarLayout={(todo || apiKind === "planner") && view === "calendar" && !(todo && selecting)} renameId={loadedTool?.id} title={loadedTool?.name} aside={toolbar ?? plannerIcons} mobilePrimary={mobileFilters} mobileItems={mobileItems} mobileSearch={searchOpen || !!query ? <ToolHeaderSearch autoFocus={searchOpen} value={query} onChange={setQuery} label={isRem ? "Search reminders" : "Search items"} count={shown.length} onClose={closeSearch}/> : undefined} settings={isRem ? undefined : <Setup opts={opts} view={view} todo={apiKind === 'todo'} noun={noun} onChange={configure}/>}>
    <div ref={listRoot} className={`wt${apiKind === 'todo' ? ' wt-task stu' : ''}`} data-bar-root={pilotList ? "" : undefined} data-selecting={selecting || undefined} data-bulk-busy={bulkBusy || !!deferred.job || undefined} data-kind={apiKind} data-list-view={view} data-calendar-layout={(todo || apiKind === "planner") && view === "calendar" && !(todo && selecting) || undefined} data-task-filter={filter}>
      {transferPrompt && <TransferPrompt names={transferPrompt.names} destination={transferPrompt.destination} onAnswer={accept => transferDecision.current?.(accept)}/>}
      <span className="list-drag-status" role="status" aria-live="polite" aria-atomic="true">{treeDrag.message}</span>
      {!mobileHeader && <div className="wt-head" data-bar-glass={pilotList ? "" : undefined}>
        <div className="wt-filters" role="group" aria-label="Filter">
          {FILTERS.map((f) => (<Btn tone="ghost" key={f.key} aria-pressed={filter === f.key} className={`wt-f${filter === f.key ? " on" : ""}`} onClick={() => setFilter(f.key)}>
              {f.name}
            </Btn>))}
        </div>
        {apiKind === 'todo' && (dueOn || hasFeature(opts, 'schedule') || hasFeature(opts, 'dependencies')) && <span className="ws-select"><select className="task-smart-filter" aria-label="More task filters" value={['today', 'upcoming', 'overdue', 'blocked'].includes(filter) ? filter : ''} onChange={e => setFilter((e.target.value || 'all') as Filter)}><option value="">Filters</option>{(dueOn || hasFeature(opts, 'schedule')) && <><option value="today">Today</option><option value="upcoming">Upcoming</option><option value="overdue">Overdue</option></>}{hasFeature(opts, 'dependencies') && <option value="blocked">Blocked</option>}</select><WIcon d={CHROME.chevron}/></span>}
        <div className="wt-head-actions">
          <span className="wt-count">
            {reset && apiKind !== "todo" && <span className="wt-hint">Resets {reset === "daily" ? "daily" : reset === "monthly" ? "monthly" : "weekly"} · </span>}
            {items ? copy.left(open, all.length) : ""}
          </span>
          {todo && parentsWithSteps.size > 0 && <button type="button" className="todo-subtasks-all" aria-label={`${allSubtasksCollapsed ? "Expand" : "Collapse"} all subtasks`} title={`${allSubtasksCollapsed ? "Expand" : "Collapse"} all subtasks`} aria-expanded={!allSubtasksCollapsed} onClick={() => setCollapsed(allSubtasksCollapsed ? new Set() : new Set(parentsWithSteps))}>
            <WIcon d="M7 6l5 5 5-5M7 13l5 5 5-5"/>
            <span>{allSubtasksCollapsed ? "Expand all" : "Collapse all"}</span>
          </button>}
          {todo && <IconBtn icon="M9 9h11v11H9zM5 15H4V4h11v1" className="todo-copy-list" label="Copy entire to-do list" title={copyStatus || "Copy entire list"} onClick={copyEntireList}/>}
        </div>
      </div>}
      {todo && <span className="list-drag-status" role="status" aria-live="polite">{copyStatus}</span>}
      {mobileHeader && todo && copyStatus && <div className="tf-copy-notice-anchor" aria-hidden="true"><span className="tf-copy-notice">{copyStatus}</span></div>}


      {selectionBar}
      {apiKind === 'todo' && hasFeature(opts, 'remind') && <div className="task-alerts"><ReminderNotice showScope={false} key={syncKey + 'tasks'} items={all.map(t => ({ ...t, dueAt: t.remindAt ?? null, done: isDone(t) }))} nowS={nowS} active={widget?.active ?? true}/>{canEdit && all.filter(t => !isDone(t) && t.remindAt && t.remindAt <= nowS).map(t => <button key={t.id} type="button" onClick={() => void patch(t, {}, { remindAt: nowS + 600 }, 'snooze that')}>Snooze {t.text} · 10 min</button>)}</div>}
      {isRem && <ReminderNotice key={syncKey} items={all} nowS={nowS} active={widget?.active ?? true}/>}
      {!mobileHeader && (!todo || searchOpen) && <div className="wt-search-panel" data-bar-glass={pilotList ? "" : undefined} id={todo ? searchId : undefined}>
      <ToolSearch value={query} onChange={setQuery} label={isRem ? "Search reminders" : "Search items"} count={shown.length} autoFocus={todo} onClose={todo ? closeSearch : undefined}>
      {todo && <span className="ws-select"><select data-view-control className="task-tag-filter" aria-label="Task order" value={taskSort} onChange={e => setTaskSort(e.target.value as typeof taskSort)}><option value="manual">Your order</option>{dueOn && <option value="due">By deadline</option>}{prioOn && <option value="priority">By priority</option>}</select><WIcon d={CHROME.chevron}/></span>}
      {apiKind === 'todo' && hasFeature(opts, 'tags') && <span className="ws-select"><select data-view-control className="task-tag-filter" aria-label="Filter by tag" value={tagFilter} onChange={e => setTagFilter(e.target.value)}><option value="">All tags</option>{[...new Set(all.flatMap(t => t.tags ?? []))].sort().map(tag => <option key={tag}>{tag}</option>)}</select><WIcon d={CHROME.chevron}/></span>}
        <button data-view-control type="button" disabled={!all.length} title="Export every item in this list, including completed items" onClick={exportCsv}>Export CSV</button>
      </ToolSearch></div>}
      {todo && taskSort !== "manual" && <EditorNotice><p className="todo-order-hint compact-tool-notice"><span>Sorted by {taskSort === 'due' ? 'deadline' : 'priority'}.</span><button type="button" onClick={() => setTaskSort("manual")}>Use your order to drag</button></p></EditorNotice>}
      {(query.trim() || tagFilter || !["all", "active", "done"].includes(filter)) && !shown.length && !archiveVisible && <p className="wt-search-empty" role="status">No tasks match the current search and filters.</p>}

      
      {progressOn && all.length > 0 && (doneCount > 0 || deferred.job?.action === "reset") && (<div className="wt-prog" data-bar-glass={pilotList ? "" : undefined}>
          {todo ? <Progress value={doneCount / all.length} label={`${doneCount} of ${all.length} ${all.length === 1 ? "task" : "tasks"} completed`}/> : <i role="progressbar" aria-label="Completed items" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={doneCount}><b style={{ width: `${doneCount / all.length * 100}%` }}/></i>}
          {(doneCount > 0 || deferred.job?.action === "reset") && canEdit && <Btn tone="ghost" title="Untick everything for next time" disabled={bulkBusy || !!deferred.job} onClick={resetAll}>Reset</Btn>}
        </div>)}

      
      
      {todo && view === "calendar" && selecting ? <div className="todo-calendar-selection" role="group" aria-label="Select calendar tasks">
        {calendarItems.map(task => <label key={task.id} className="todo-calendar-select-row" data-selected={selected.has(task.id) || undefined}>
          <input type="checkbox" checked={selected.has(task.id)} disabled={bulkBusy || !!deferred.job || task.id.startsWith("tmp_")} aria-label={`Select ${task.text}`} onChange={() => toggleSelected(task.id)}/>
          <span>{task.text}<small>{task.dueAt ? fmtDue(task.dueAt, false) : "No date"}</small></span>
        </label>)}
        {!calendarItems.length && <p className="wt-empty">No active tasks match these filters.</p>}
      </div> : (todo || apiKind === "planner") && view === "calendar" ? (<TodoCalendar noun={noun} items={calendarItems} stepCounts={stepCounts} isDone={isDone} canEdit={canEdit && !bulkBusy && !deferred.job} counts={dueDays} onToggle={(t) => void toggle(t)} onOpen={(t) => setEditingId(t.id)} onMove={(t, ymd) => { const dueAt = ymd ? fromDateInput(ymd) : null; return patch(t, { dueAt }, { at: dueAt }, "reschedule that"); }} drag={{ maxDepth: TODO_MAX_DEPTH, tool: treeTool, onTransfer: transferTo, confirmTransfer, undo: armUndo, normalizeDrop,
                onFocus: () => {
                    if (widget)
                        focusToolForDrag(widget.id);
                },
                enabled: canEdit && (widget?.active ?? true), scope: JSON.stringify([syncKey, view, filter, query, tagFilter]),
                blocked: () => bulkLock.current || selecting || reorderBusy.current || writing.current > 0 || editingId !== null,
                onStart: beginDrag, onEnd: done, onDrop: (id, target) => moveTo(id, target, false).then(Boolean) }} onAddOn={(ymd) => { setDay(ymd); setUnder(null); addInput.current?.focus(); }} activeDay={day} onPickDay={(ymd) => { setDay(ymd); setUnder(null); }}/>) : grid && gridRows ? (<div className="wt-grid" ref={listRef} tabIndex={0} role="region" aria-label="Planner; scroll horizontally for more columns" style={{ "--wt-cols": grid.cols.length } as React.CSSProperties}>
          <div className="wt-gridhead">
            <span />
            {grid.cols.map((c) => <span key={c}>{c}</span>)}
          </div>
          {gridRows.map((d) => (<div key={d} className={`wt-gridrow${d === todayRow ? " today" : ""}`}>
              <span className="wt-gridday">{d}{d === todayRow && <b aria-label="Today"/>}</span>
              {grid.cols.map((c) => {
                    const here = shown.filter((t) => { const cell = gridCell(grid, t.day, t.slot); return cell.day === d && cell.slot === c; });
                    const on = cell?.day === d && cell?.slot === c;
                    return (<div key={c} {...laneProps({ day: d, slot: c }, `${d} · ${c}`)} className={`wt-cell${on ? " on" : ""}`} role="button" tabIndex={0} title={`Add to ${d} · ${c}`} onClick={() => setCell({ day: d, slot: c })} onKeyDown={(e) => {
                            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                e.preventDefault();
                                setCell({ day: d, slot: c });
                            }
                        }}>
                    {here.map((t) => row(t))}
                    {todo && here.length > 0 && <div className="todo-lane-end" data-list-end aria-hidden="true"/>}
                  </div>);
                })}
            </div>))}
        </div>) : view === "board" && sections ? (<div className="wt-board" ref={listRef} tabIndex={0} role="region" aria-label="Board; scroll horizontally for more columns" style={{ "--wt-cols": sections.length } as React.CSSProperties}>
          {sections.map((sec) => {
                const here = shown.filter((t) => listSection(sections, t.section) === sec);
                const on = laneTarget === sec;
                return (<div key={sec} {...laneProps({ section: sec }, sec)} className={`wt-col${on ? " on" : ""}`} onClick={() => {
                        if (section !== sec)
                            setSection(sec);
                    }}>
                <div className={`wt-colhead${wip && here.length > wip ? " over" : ""}`}>
                  {sec} <small>{laneCount(sec, here.length)}{wip ? ` / ${wip}` : ""}</small>
                </div>
                <div className="wt-colbody">{here.map((t) => row(t))}{todo && !here.length && laneEmpty(sec)}{todo && here.length > 0 && <div className="todo-lane-end" data-list-end aria-hidden="true"/>}{todo && here.length > 0 && laneAdd(sec)}{todo && foldSections && completedFold(sec, sec)}</div>
              </div>);
            })}
        </div>) : (<div className="wt-list" data-bar-scroll={pilotList ? "full" : undefined} ref={listRef} tabIndex={todo ? 0 : undefined} role={todo ? "region" : undefined} aria-label={todo ? "Tasks; scroll horizontally in narrow panels" : undefined} {...(!sections ? laneProps({}, "List") : {})}>
        {byWhen ? byWhen.map((g) => (<div key={g.name} className="wt-secgroup">
            <div className={`wt-sec${g.late ? " late" : ""}`}>{g.name} <small>{g.rows.length}</small></div>
            {g.rows.map((t) => row(t))}
          </div>)) : sections ? sections.map((sec) => {
                const rows = shown.filter((t) => listSection(sections, t.section) === sec);
                return (<div key={sec} className={`wt-secgroup${todo ? " todo-section" : ""}`} {...laneProps({ section: sec }, sec)}>
              <div className="wt-sec">{sec} <small>{todo ? laneCount(sec, rows.length) : rows.length}</small></div>
              {rows.map((t) => row(t))}{todo && !rows.length && laneEmpty(sec)}
              {todo && rows.length > 0 && <div className="todo-lane-end" data-list-end aria-hidden="true"/>}
              {todo && rows.length > 0 && sections.length > 1 && laneAdd(sec)}
              {todo && foldSections && completedFold(sec, sec)}
            </div>);
            }) : shown.map((t) => row(t))}
        {todo && !sections && !byWhen && shown.length > 0 && <div className="todo-lane-end" data-list-end aria-hidden="true"/>}
        {items && !shown.length && !archivedRoots.length && !sections && !query.trim() && !tagFilter && ["all", "active", "done"].includes(filter) && (<p className="wt-empty">
            {filter === "done" ? "Nothing ticked off yet."
                    : filter === "active" ? "All done — nothing left here."
                        : canEdit ? <>{copy.empty}<br /><small>{copy.hint}</small></> : "No items yet."}
          </p>)}
      
      {again.length > 0 && !draft.trim() && canEdit && (<div className="wt-again" role="group" aria-label="Buy again">
          {again.map((t) => (<Btn key={t.id} tone="ghost" className="wt-agbtn" icon={SK.undo} disabled={bulkBusy || !!deferred.job || againBusy.has(t.id) || alreadyActive(t)} title={alreadyActive(t) ? "Already on your list" : `Add “${t.text}” again`} onClick={() => void readd(t)}><span>{t.text}{t.qty ? ` · ${t.qty}` : ""}</span></Btn>))}
        </div>)}

      {tabbedList && !foldSections && completedFold("", "Completed")}
      </div>)}

      {(todo || apiKind === "planner") && view === "calendar" && (() => {
            const t = all.find(x => x.id === editingId);
            return t && !archivedIds.has(t.id) ? <ItemEditor key={t.id} noun={noun[0]} dueCounts={dueDays} todo={todo} error={err} item={retryEdit?.id === t.id ? retryEdit : t} base={t} qtyOn={qtyOn} dueOn={dueOn} reminder={false} grid={null} sections={sections} features={todo ? opts.features : undefined} defaultRepeat={opts.reset} items={all} readOnly={!canEdit} onRemove={() => { setEditingId(null); void remove(t); }} onCancel={() => setEditingId(null)} onSave={async (wire) => saveEdit(t, wire)}/> : null;
        })()}
      {!foldSections && !(tabbedList && view !== "calendar" && !(grid && gridRows) && !(view === "board" && sections)) && completedFold("", "Completed")}
      {deferred.job ? <div className="todo-bulk-toast" role="status" aria-live="polite" aria-atomic="true">
        <span>{deferred.job.phase === "waiting" ? `${deferred.job.action === "reset" ? "Reset" : "Removed"} ${deferred.job.rows.length} ${deferred.job.rows.length === 1 ? "item" : "items"}${isOffline() ? " · Waiting for connection" : ""}` : `Saving ${deferred.job.confirmed} of ${deferred.job.roots.length}…`}</span>
        {deferred.job.phase === "waiting" && <Btn tone="ghost" icon={SK.undo} onClick={() => void deferred.undo()}>Undo</Btn>}
      </div> : undoNode}
      {canEdit && refusedDrafts.length > 0 && <div className="todo-recovery" data-bar-glass={pilotList ? "" : undefined} role="region" aria-label="Unsaved inputs">
        <Notice>{refusedDrafts.length} {refusedDrafts.length === 1 ? "item was" : "items were"} not added. Your input is kept.</Notice>
        {refusedDrafts.map(value => <div className="todo-recovery-row" key={value.id}><span title={value.text}>{value.text}{value.qty ? ` · ${value.qty}` : ""}</span>
          <Btn tone="ghost" disabled={!!draft.trim() || !!qty.trim() || !!draftImages.length || bulkBusy || !!deferred.job} onClick={() => restoreRefused(value)}>Restore input</Btn></div>)}
        {(!!draft.trim() || !!qty.trim() || !!draftImages.length) && <p>Finish this draft to restore another input.</p>}
      </div>}

      {!canEdit ? null : apiKind === "todo" && !isRem ? composer : dueOn ? (<KeyboardAwareComposer onComposingChange={setComposeOpen} className="wt-add2" data-alert-above="" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <ToolComposerOptions open={composeOpen}>
          {isRem && <div className="wt-reminder-repeat"><label>Repeat <span className="ws-select"><select aria-label="Repeat reminder" value={repeat} onChange={e => setRepeat(e.target.value)}><option value="once">Once</option><option value="daily">Every day</option><option value="weekly">Every week</option></select><WIcon d={CHROME.chevron}/></span></label></div>}
          {!todo && targetChip}
          {prioPicker}
          {sectionPicker}
          <div className="wt-row">
            
            {isRem
                ? <DateTimeField value={when} onChange={setWhen} label="When" className="wt-dtpick" refocus={addInput}/>
                : <DatePicker value={day} onChange={setDay} label="Due" placeholder="No date" className="wt-dtpick" refocus={addInput}/>}
          </div>
          </ToolComposerOptions>
          {textRow}
        </KeyboardAwareComposer>) : (<KeyboardAwareComposer onComposingChange={setComposeOpen} className="wt-add" data-has-sections={!!sectionPicker || undefined} data-has-prios={!!prioPicker || undefined} data-alert-above="" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <ToolComposerOptions open={composeOpen}>
          {isRem && <div className="wt-reminder-repeat"><label>Repeat <span className="ws-select"><select aria-label="Repeat reminder" value={repeat} onChange={e => setRepeat(e.target.value)}><option value="once">Once</option><option value="daily">Every day</option><option value="weekly">Every week</option></select><WIcon d={CHROME.chevron}/></span></label></div>}
          {!todo && targetChip}
          {prioPicker}
          {sectionPicker}
          </ToolComposerOptions>
          {textRow}
        </KeyboardAwareComposer>)}
    </div>
    </ToolFrame>);
}
type Swipe = {
    id: string;
    x: number;
    y: number;
    axis: "" | "x" | "y";
    el: HTMLElement;
    card: HTMLElement | null;
    line: HTMLElement | null;
    w: number;
    at: number;
    t: number;
    vx: number;
    armed: boolean;
};
const swipeArm = (w: number) => Math.max(72, Math.min(120, w * 0.28));
const swipeTravel = (dx: number, w: number) => {
    const free = w * 0.6, a = Math.abs(dx);
    return Math.sign(dx) * Math.min(w, a <= free ? a : free + (a - free) * 0.3);
};
const SWIPE_HOME = "cubic-bezier(.2,.9,.25,1)";
const buzz = (ms: number) => {
    try {
        navigator.vibrate?.(ms);
    }
    catch { }
};
const stillMotion = () => {
    try {
        return matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    catch {
        return false;
    }
};
const swipeGen = new WeakMap<HTMLElement, number>();
const SWIPE_STYLES = ["--sw-x", "--sw-a", "--sw-p", "--sw-ride", "--sw-l", "--sw-w", "--sw-h", "height", "overflow", "transition", "margin-top", "margin-bottom", "opacity"];
function clearCard(card: HTMLElement, line: HTMLElement) {
    card.style.removeProperty("transform");
    card.style.removeProperty("transition");
    for (const name of SWIPE_STYLES)
        line.style.removeProperty(name);
    for (const key of ["swipe", "swipeArmed", "swipeHome", "swipeDone"])
        delete line.dataset[key];
}
function settleCard(card: HTMLElement, line: HTMLElement, ms: number, ease: string, keep = false) {
    const gen = swipeGen.get(line);
    card.style.transition = `transform ${ms}ms ${ease}`;
    card.style.transform = "translate3d(0,0,0)";
    if (!keep)
        line.dataset.swipeHome = "";
    window.setTimeout(() => {
        if (swipeGen.get(line) === gen)
            clearCard(card, line);
    }, ms + 20);
}
function moveCard(sw: Swipe, card: HTMLElement, line: HTMLElement, dx: number, time: number) {
    const at = swipeTravel(dx, sw.w), arm = swipeArm(sw.w), a = Math.abs(at);
    sw.vx = sw.vx * 0.4 + ((at - sw.at) / Math.max(1, time - sw.t)) * 0.6;
    sw.at = at;
    sw.t = time;
    card.style.transform = `translate3d(${at}px,0,0)`;
    line.style.setProperty("--sw-a", String(Math.round(a)));
    line.style.setProperty("--sw-p", String(Math.min(1, a / arm)));
    line.style.setProperty("--sw-ride", `${a > arm ? at - Math.sign(at) * arm : 0}px`);
    if (a > 4)
        line.dataset.swipe = at > 0 ? "right" : "left";
    else
        delete line.dataset.swipe;
    const armed = a >= arm;
    if (armed !== sw.armed) {
        sw.armed = armed;
        if (armed)
            line.dataset.swipeArmed = "";
        else
            delete line.dataset.swipeArmed;
        buzz(armed ? 10 : 5);
    }
}
function editChange(wire: Record<string, unknown>): Partial<Item> {
    const change: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(wire)) {
        if (key === "timeZone")
            continue;
        if (key === "at")
            change.dueAt = value;
        else if (key === "priority")
            change.priority = value === "none" ? null : value;
        else if (key === "text")
            change.text = String(value).replace(/\s+/g, " ").trim();
        else if (key === "qty")
            change.qty = String(value).trim() || null;
        else
            change[key] = value;
    }
    return change as Partial<Item>;
}
const DUE_ICON = "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 9.5h16M8 3v4M16 3v4";
function ItemEditor({ noun = "task", dueCounts, todo, error, item, base, qtyOn, dueOn, reminder, grid, sections, onSave, onCancel, onMove, first, last, features, items, readOnly, defaultRepeat, onRemove, onAddStep, attachments }: {
    attachments?: ReactNode;
    onRemove?: () => void;
    onAddStep?: () => void;
    dueCounts?: ReadonlyMap<string, number>;
    todo?: boolean;
    error?: string | null;
    features?: string[];
    items?: Item[];
    readOnly?: boolean;
    defaultRepeat?: "daily" | "weekly" | "monthly";
    item: Item;
    base?: Item;
    qtyOn: boolean;
    dueOn: boolean;
    reminder: boolean;
    grid: Grid | null;
    sections: string[] | null;
    noun?: string;
    onSave: (wire: Record<string, unknown>) => Promise<void>;
    onCancel: () => void;
    onMove?: (direction: -1 | 1) => void;
    first?: boolean;
    last?: boolean;
}) {
    const [details, setDetails] = useState<TaskDetails>(() => ({ ...item, ...(features?.includes("routine") && item.recurrence === undefined ? { recurrence: { every: 1, unit: defaultRepeat === "weekly" ? "week" : "day", afterCompletion: false, weekdays: [], timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } } : {}) }));
    const [priority, setPriority] = useState(item.priority ?? 0);
    const [initial] = useState(base ?? item);
    const [text, setText] = useState(item.text), [qty, setQty] = useState(item.qty ?? "");
    const [at, setAt] = useState(item.dueAt ? toLocalInput(item.dueAt) : "");
    const [repeat, setRepeat] = useState(item.repeat ?? "once");
    const [section, setSection] = useState(sections ? listSection(sections, item.section) : "");
    const startCell = grid ? gridCell(grid, item.day, item.slot) : null, initialCell = grid ? gridCell(grid, initial.day, initial.slot) : null;
    const [day, setDay] = useState(startCell?.day ?? ""), [slot, setSlot] = useState(startCell?.slot ?? "");
    const [busy, setBusy] = useState(false);
    const dialog = useRef<HTMLDialogElement>(null), titleId = useId();
    const nameField = useRef<HTMLTextAreaElement>(null);
    useLayoutEffect(() => {
        const element = dialog.current;
        if (!todo || !element)
            return;
        element.showModal();
        const field = nameField.current;
        if (field && !field.disabled) {
            field.focus({ preventScroll: true });
            field.setSelectionRange(field.value.length, field.value.length);
        }
        return () => element.close();
    }, [todo]);
    useLayoutEffect(() => {
        const field = nameField.current;
        if (!field || CSS.supports?.("field-sizing", "content"))
            return;
        field.style.height = "auto";
        field.style.height = `${field.scrollHeight}px`;
    }, [text]);
    const dismiss = () => {
        if (!busy) {
            dialog.current?.close();
            onCancel();
        }
    };
    const check = useFieldErrors({ text: !text.trim() && (todo ? "Enter a task name." : "Enter the item’s text.") });
    const save = async () => {
        if (busy || check.stop())
            return;
        const wire: Record<string, unknown> = {};
        for (const key of ['notes', 'links', 'tags', 'scheduledAt', 'remindAt', 'assignee', 'blockedBy', 'recurrence'] as const)
            if (JSON.stringify(details[key]) !== JSON.stringify(initial[key]))
                wire[key] = details[key];
        if (features?.includes("priority") && priority !== (initial.priority ?? 0))
            wire.priority = priority || "none";
        if (text.trim() !== initial.text)
            wire.text = text;
        if (qtyOn && qty !== (initial.qty ?? ""))
            wire.qty = qty;
        const date = fromLocalInput(at);
        if (dueOn && date !== initial.dueAt)
            wire.at = date;
        if (reminder && repeat !== (initial.repeat ?? "once")) {
            wire.repeat = isReminderRepeat(repeat) ? repeat : null;
            wire.timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        }
        if (sections && section !== listSection(sections, initial.section))
            wire.section = section;
        if (grid && day !== initialCell?.day)
            wire.day = day;
        if (grid && slot !== initialCell?.slot)
            wire.slot = slot;
        if (!Object.keys(wire).length) {
            onCancel();
            return;
        }
        setBusy(true);
        await onSave(wire);
        setBusy(false);
    };
    if (!todo)
        return <form className="wt-editor" noValidate onSubmit={e => { e.preventDefault(); void save(); }} onKeyDown={e => {
                if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!busy)
                        dismiss();
                }
            }}>
    <fieldset disabled={readOnly || busy}>
    {onMove && <ButtonRow align="end" className="wt-editor-actions" role="group" aria-label="Reorder item"><button type="button" disabled={busy || first} onClick={() => onMove(-1)}>Move up</button><button type="button" disabled={busy || last} onClick={() => onMove(1)}>Move down</button></ButtonRow>}
    <label>Item<input autoFocus aria-label="Item text" value={text} maxLength={TEXT_MAX} required onChange={e => setText(e.target.value)} {...check.field("text")}/>{check.message("text")}</label>
    {qtyOn && <label>Quantity<input aria-label="Item quantity" value={qty} maxLength={QTY_MAX} onChange={e => setQty(e.target.value)}/></label>}
    
    {dueOn && (reminder
                ? <div className="wt-editor-field"><span>When</span><DateTimeField value={at} onChange={setAt} label="Reminder"/></div>
                : <div className="wt-editor-field"><span>Due</span><DatePicker value={at ? at.slice(0, 10) : ""} onChange={v => setAt(v ? `${v}T23:59` : "")} label="Due date" placeholder="No date" className="dp-field" counts={dueCounts}/></div>)}
    {reminder && <label>Repeat<span className="ws-select"><select aria-label="Item repeat" value={repeat} onChange={e => setRepeat(e.target.value)}><option value="once">Once</option><option value="daily">Every day</option><option value="weekly">Every week</option></select><WIcon d={CHROME.chevron}/></span></label>}
    {sections && <label>Section<span className="ws-select"><select aria-label="Item section" value={section} onChange={e => setSection(e.target.value)}>{sections.map(s => <option key={s}>{s}</option>)}</select><WIcon d={CHROME.chevron}/></span></label>}
    {grid && <><label>Day<span className="ws-select"><select aria-label="Item day" value={day} onChange={e => setDay(e.target.value)}>{(grid.rows === "day" ? ["Today"] : WEEKDAYS).map(s => <option key={s}>{s}</option>)}</select><WIcon d={CHROME.chevron}/></span></label><label>Slot<span className="ws-select"><select aria-label="Item slot" value={slot} onChange={e => setSlot(e.target.value)}>{grid.cols.map(s => <option key={s}>{s}</option>)}</select><WIcon d={CHROME.chevron}/></span></label></>}
    {features?.includes('priority') && <label>Priority<span className="ws-select"><select aria-label="Task priority" value={priority} onChange={e => setPriority(Number(e.target.value))}><option value={0}>None</option>{PRIORITIES.map(p => <option key={p.n} value={p.n}>{p.name}</option>)}</select><WIcon d={CHROME.chevron}/></span></label>}
    {features && <TaskFields item={item} items={items ?? []} features={features} value={details} onChange={patch => setDetails(d => ({ ...d, ...patch }))}/>}
    {attachments && <div className="wt-editor-field"><span>Images</span>{attachments}</div>}
    </fieldset>
    <ButtonRow align="end" className="wt-editor-actions">{!readOnly && onAddStep && <button type="button" disabled={busy} onClick={onAddStep}>Add step</button>}{!readOnly && onRemove && <button type="button" disabled={busy} onClick={onRemove}>Remove {noun}</button>}{reminder && <button type="button" onClick={() => setAt(toLocalInput(Math.floor(Date.now() / 1000) + 3600))}>In 1 hour</button>}<button type="button" disabled={busy} onClick={dismiss}>{readOnly ? "Close" : "Cancel"}</button><button disabled={readOnly || busy} {...keepKeyboard}><BusyLabel busy={busy} label="Save" busyLabel="Saving…"/></button></ButtonRow>
  </form>;
    const enterSaves = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing)
            return;
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
    };
    const priorityName = PRIORITIES.find(p => p.n === priority)?.name ?? "None";
    const chevron = <WIcon className="todo-editor-chev" d="M9 5l7 7-7 7"/>;
    return <dialog ref={dialog} className="todo-task-dialog stu" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); dismiss(); }} onKeyDown={event => event.stopPropagation()} onClick={event => {
            if (event.target !== event.currentTarget)
                return;
            const box = event.currentTarget.getBoundingClientRect();
            if (event.clientY < box.top || event.clientY > box.bottom || event.clientX < box.left || event.clientX > box.right)
                dismiss();
        }}>
    <form className="wt-editor todo-editor" noValidate onSubmit={e => { e.preventDefault(); void save(); }} onKeyDown={e => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                if (!busy)
                    dismiss();
            }
        }}>
      <div className="todo-editor-head">
        {!readOnly && <Btn tone="ghost" className="todo-editor-cancel" disabled={busy} onClick={dismiss}>Cancel</Btn>}
        <h3 id={titleId}>{readOnly ? `${noun[0].toUpperCase()}${noun.slice(1)} details` : item.parentId ? "Edit step" : `Edit ${noun}`}</h3>
        {readOnly
            ? <Btn tone="ghost" className="todo-editor-done" onClick={dismiss}>Done</Btn>
            : <Btn tone="primary" type="submit" className="todo-editor-save" disabled={busy} {...keepKeyboard}><BusyLabel busy={busy} label="Save" busyLabel="Saving…"/></Btn>}
      </div>
      <fieldset disabled={readOnly || busy}>
        <div className="todo-editor-card todo-editor-name">
          <textarea aria-label="Item text" rows={1} value={text} maxLength={TEXT_MAX} required placeholder="Task name" enterKeyHint="done" onChange={e => setText(e.target.value)} onKeyDown={enterSaves} {...check.field("text", { ref: nameField })}/>
        </div>
        {check.message("text", "todo-editor-fielderror")}
        {error && <p className="todo-editor-error" role="alert">{error}</p>}
        {(dueOn || qtyOn || sections || grid || features?.includes("priority")) && <div className="todo-editor-card todo-editor-rows">
          {dueOn && <div className="todo-editor-row">
            <span className="todo-editor-ic" aria-hidden="true"><WIcon d={DUE_ICON}/></span><span className="todo-editor-label">{reminder ? "When" : "Due"}</span>
            {reminder ? <DateTimeField value={at} onChange={setAt} label="Reminder"/>
                    : <DatePicker value={at ? at.slice(0, 10) : ""} onChange={v => setAt(v ? `${v}T23:59` : "")} label="Due date" placeholder="No date" className="todo-editor-pick" counts={dueCounts}/>}
            {!reminder && chevron}
          </div>}
          {features?.includes("priority") && <div className="todo-editor-row">
            <span className="todo-editor-ic" aria-hidden="true"><WIcon d={FLAG}/></span><span className="todo-editor-label">Priority</span>
            <span className={`todo-editor-value p${priority}`}>{priorityName}</span>{chevron}
            <select aria-label="Task priority" value={priority} onChange={e => setPriority(Number(e.target.value))}><option value={0}>None</option>{PRIORITIES.map(p => <option key={p.n} value={p.n}>{p.name}</option>)}</select>
          </div>}
          {qtyOn && <label className="todo-editor-row">
            <span className="todo-editor-ic" aria-hidden="true"><WIcon d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"/></span><span className="todo-editor-label">Quantity</span>
            <input className="todo-editor-inline" aria-label="Item quantity" placeholder="Add" value={qty} maxLength={QTY_MAX} onChange={e => setQty(e.target.value)}/>
          </label>}
          {sections && <div className="todo-editor-row">
            <span className="todo-editor-ic" aria-hidden="true"><WIcon d="M4 5h6v14H4zM14 5h6v9h-6z"/></span><span className="todo-editor-label">Section</span>
            <span className="todo-editor-value">{section}</span>{chevron}
            <select aria-label="Item section" value={section} onChange={e => setSection(e.target.value)}>{sections.map(s => <option key={s}>{s}</option>)}</select>
          </div>}
          {grid && <>
            <div className="todo-editor-row">
              <span className="todo-editor-ic" aria-hidden="true"><WIcon d={DUE_ICON}/></span><span className="todo-editor-label">Day</span>
              <span className="todo-editor-value">{day}</span>{chevron}
              <select aria-label="Item day" value={day} onChange={e => setDay(e.target.value)}>{(grid.rows === "day" ? ["Today"] : WEEKDAYS).map(s => <option key={s}>{s}</option>)}</select>
            </div>
            <div className="todo-editor-row">
              <span className="todo-editor-ic" aria-hidden="true"><WIcon d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/></span><span className="todo-editor-label">Slot</span>
              <span className="todo-editor-value">{slot}</span>{chevron}
              <select aria-label="Item slot" value={slot} onChange={e => setSlot(e.target.value)}>{grid.cols.map(s => <option key={s}>{s}</option>)}</select>
            </div>
          </>}
        </div>}
        {features && <div className="todo-editor-card todo-editor-more"><TaskFields item={item} items={items ?? []} features={features} value={details} onChange={patch => setDetails(d => ({ ...d, ...patch }))}/></div>}
        {attachments && <div className="todo-editor-card todo-editor-more"><span className="todo-editor-cap">Images</span>{attachments}</div>}
        {!readOnly && (onAddStep || onRemove) && <div className="todo-editor-card todo-editor-rows">
          {onAddStep && <button type="button" className="todo-editor-row todo-editor-step" onClick={onAddStep}>
            <span className="todo-editor-ic" aria-hidden="true"><WIcon d={CHROME.plus}/></span><span className="todo-editor-label">Add step</span>
          </button>}
          {onRemove && <button type="button" className="todo-editor-row todo-editor-remove" onClick={onRemove}>
            <span className="todo-editor-ic" aria-hidden="true"><WIcon d={CHROME.trash}/></span><span className="todo-editor-label">Remove {noun}</span>
          </button>}
        </div>}
      </fieldset>
    </form>
  </dialog>;
}
function TransferPrompt({ names, destination, onAnswer }: {
    names: string[];
    destination: string;
    onAnswer: (accept: boolean) => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null), title = useId();
    useEffect(() => { dialog.current?.showModal(); }, []);
    return <dialog ref={dialog} className="todo-transfer-dialog" aria-labelledby={title} onCancel={event => { event.preventDefault(); onAnswer(false); }} onKeyDown={event => event.stopPropagation()}>
    <h3 id={title}>Move linked tasks too?</h3>
    <p>These tasks share dependencies. Move them and their steps to <strong>{destination}</strong> to keep every link working.</p>
    <ul>{names.slice(0, 8).map((name, index) => <li key={index}>{name}</li>)}{names.length > 8 && <li>And {names.length - 8} more</li>}</ul>
    <ButtonRow align="end"><button type="button" autoFocus onClick={() => onAnswer(false)}>Cancel</button><button type="button" className="todo-transfer-accept" onClick={() => onAnswer(true)}>Move {names.length + 1} {(names.length + 1) === 1 ? "task" : "tasks"}</button></ButtonRow>
  </dialog>;
}
function clipboardPictures(data: DataTransfer) {
    const files = [...data.files].filter(file => file.type.startsWith("image/"));
    if (!files.length)
        for (const item of Array.from(data.items))
            if (item.kind === "file" && item.type.startsWith("image/")) {
                const file = item.getAsFile();
                if (file)
                    files.push(file);
            }
    return files;
}
const PICTURE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
function StepAdd({ parent, open, onOpen, onClose, onAdd, pictures }: {
    parent: string;
    open: boolean;
    onOpen: () => void;
    onClose: () => void;
    onAdd: (text: string, images: string[], restore: (text: string, images: string[]) => void) => void;
    pictures?: {
        tool: string;
        guest: boolean;
        onGate: () => void;
        onError: (message: string) => void;
    };
}) {
    const [text, setText] = useState("");
    const [images, setImages] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const input = useRef<HTMLInputElement>(null), box = useRef<ListImagesHandle>(null), file = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (open)
            input.current?.focus();
    }, [open]);
    if (!open)
        return <button type="button" className="todo-step-add" onClick={onOpen}><WIcon d={ICON_PLUS}/>Add subtask</button>;
    const attach = (files: readonly File[]) => {
        if (!files.length || !pictures)
            return;
        if (pictures.guest) {
            pictures.onGate();
            return;
        }
        if (!pictures.tool) {
            pictures.onError("Open this list online before attaching an image.");
            return;
        }
        box.current?.upload(files);
    };
    return <form className="todo-step-add todo-step-add-open" onSubmit={e => {
            e.preventDefault();
            e.stopPropagation();
            const value = text.trim();
            if (!value || busy)
                return;
            const sent = images;
            setText("");
            setImages([]);
            onAdd(value, sent, (restored, again) => { setText(restored); setImages(again); });
        }} onPaste={pictures ? e => {
            const files = clipboardPictures(e.clipboardData);
            if (!files.length)
                return;
            e.preventDefault();
            attach(files);
        } : undefined} onDragOver={pictures ? e => {
            if ([...e.dataTransfer.types].includes("Files")) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
            }
        } : undefined} onDrop={pictures ? e => {
            if (!e.dataTransfer.files.length)
                return;
            e.preventDefault();
            attach([...e.dataTransfer.files]);
        } : undefined}>
    {pictures && <ListImages ref={box} compact kind="todo" tool={pictures.tool} images={images} editing onBusy={setBusy} onChange={next => { setImages(next); return true; }}/>}
    {pictures && <input ref={file} type="file" accept={PICTURE_ACCEPT} multiple hidden onChange={e => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                attach(files);
                if (!document.documentElement.hasAttribute("data-ws-touch"))
                    input.current?.focus({ preventScroll: true });
            }}/>}
    <span className="todo-step-add-box" aria-hidden="true"/>
    <input ref={input} value={text} maxLength={TEXT_MAX} placeholder="Subtask name" aria-label={`New subtask of ${parent}`} onChange={e => setText(e.target.value)} onBlur={() => {
            if (document.hasFocus() && !text.trim() && !images.length && !busy)
                onClose();
        }} onKeyDown={e => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setText("");
                setImages([]);
                onClose();
            }
        }}/>
    {pictures && <IconBtn icon={SK.image} className="todo-step-attach" label={`Attach images to the new subtask of ${parent}`} disabled={busy || images.length >= LIST_IMAGES_MAX} onMouseDown={e => e.preventDefault()} onClick={() => {
                if (pictures.guest) {
                    pictures.onGate();
                    return;
                }
                file.current?.click();
            }}/>}
    <button type="submit" {...keepKeyboard} disabled={!text.trim() || busy}>Add</button>
  </form>;
}

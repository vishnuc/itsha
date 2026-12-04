"use client";
import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { Item } from "../items.ts";
import { WIcon } from "../WIcon.tsx";
import { boundPanelPopover } from "../panel-popover.ts";
import { DatePicker, toYmd } from "../DatePicker.tsx";
import { formatDate } from "../date-format.ts";
import { useTodoPrefs, weekOffset, type WeekStart } from "../todo-prefs.ts";
import { stepLaneKey, type TreeDrop } from "../tree-drag.ts";
import { treeDragJustEnded, useTreeDrag, type TreeDragOptions, type TreeOutside } from "./useTreeDrag.ts";
import { chipsShown, useMonthFit } from "./calendar-fit.ts";
import "./todo-calendar.css";
export type CalendarProps = {
    items: Item[];
    isDone: (item: Item) => boolean;
    canEdit: boolean;
    onToggle: (item: Item) => void;
    onOpen: (item: Item) => void;
    onMove: (item: Item, day: string | null) => Promise<boolean> | void;
    onAddOn: (day: string) => void;
    activeDay?: string;
    onPickDay: (day: string) => void;
    counts?: ReadonlyMap<string, number>;
    drag: Omit<TreeDragOptions, "root" | "outside" | "onSetCollapsed" | "landed">;
    noun?: readonly [
        string,
        string
    ];
    stepCounts?: ReadonlyMap<string, {
        done: number;
        total: number;
    }>;
};
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const weekOf = (d: Date, weekStart: WeekStart) => addDays(startOfDay(d), -weekOffset(d, weekStart));
const STEP_ASIDE = 24;
const shortDay = (ymd: string) => formatDate(new Date(`${ymd}T12:00`), { weekday: "short", day: "numeric", month: "short" });
export default function TodoCalendar({ items, isDone, canEdit, onToggle, onOpen, onMove, onAddOn, activeDay, onPickDay, counts, drag, noun = ["task", "tasks"], stepCounts }: CalendarProps) {
    const lines = (n: number) => (n === 1 ? noun[0] : noun[1]), a1 = `${/^[aeiou]/i.test(noun[0]) ? "an" : "a"} ${noun[0]}`;
    const [mode, setMode] = useState<"month" | "week">(() => {
        try {
            return localStorage.getItem("itsha-calendar-mode") === "week" ? "week" : "month";
        }
        catch {
            return "month";
        }
    });
    const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
    const [noDateOpen, setNoDateOpen] = useState(false);
    const [dayPop, setDayPop] = useState<string | null>(null);
    const [openSubs, setOpenSubs] = useState<ReadonlySet<string>>(() => new Set());
    const dayPopRef = useRef<HTMLDivElement>(null), dayAnchor = useRef<HTMLElement | null>(null), keepFocus = useRef(false);
    const tcRef = useRef<HTMLDivElement>(null);
    const calRef = useRef<HTMLDivElement>(null);
    const [calWidth, setCalWidth] = useState(0);
    const [coarse, setCoarse] = useState(false);
    useEffect(() => {
        const pointer = window.matchMedia("(pointer: coarse)");
        const update = () => setCoarse(pointer.matches);
        update();
        pointer.addEventListener("change", update);
        return () => pointer.removeEventListener("change", update);
    }, []);
    useEffect(() => {
        const el = calRef.current;
        if (!el)
            return;
        const ro = new ResizeObserver(([entry]) => {
            const w = entry.contentRect.width;
            if (w > 0)
                setCalWidth(w < 480 ? 1 : w < 560 ? 480 : w < 600 ? 560 : 600);
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const moreAt = calWidth && calWidth < 560 ? 1 : 3;
    const compact = mode === "month" && calWidth > 0 && calWidth < (coarse ? 600 : 480);
    const placeDay = () => {
        const pop = dayPopRef.current;
        if (!pop || !pop.matches(":popover-open") || pop.classList.contains("list-dragging"))
            return;
        const anchor = dayAnchor.current;
        const bounds = anchor?.isConnected ? boundPanelPopover(pop, anchor) : null;
        const box = pop.getBoundingClientRect();
        const vw = window.visualViewport?.width ?? window.innerWidth, vh = window.visualViewport?.height ?? window.innerHeight;
        if (!anchor?.isConnected) {
            pop.style.left = `${Math.max(8, Math.min(box.left, vw - box.width - 8))}px`;
            pop.style.top = `${Math.max(8, Math.min(box.top, vh - box.height - 8))}px`;
            return;
        }
        const r = anchor.getBoundingClientRect();
        pop.style.left = `${Math.max(bounds!.left, Math.min(r.left, bounds!.right - box.width))}px`;
        const below = r.bottom + 6, above = r.top - box.height - 6;
        pop.style.top = `${below + box.height <= vh - 8 ? below : above >= 8 ? above : Math.max(8, vh - box.height - 8)}px`;
    };
    const openDay = (key: string, anchor: HTMLElement, expand: string | null = null) => {
        dayAnchor.current = anchor;
        setDayPop(key);
        setOpenSubs(expand ? new Set([expand]) : new Set());
        const pop = dayPopRef.current;
        if (!pop)
            return;
        pop.showPopover();
        placeDay();
        if (expand)
            requestAnimationFrame(() => requestAnimationFrame(() => {
                const group = [...pop.querySelectorAll<HTMLElement>("[data-list-row]")].find(row => row.dataset.id === expand);
                if (!group)
                    return;
                const r = group.getBoundingClientRect(), box = pop.getBoundingClientRect();
                if (r.bottom > box.bottom - 8)
                    pop.scrollTop += Math.min(r.bottom - box.bottom + 8, r.top - box.top - 44);
                else if (r.top < box.top + 44)
                    pop.scrollTop -= box.top + 44 - r.top;
            }));
    };
    useEffect(() => {
        const pop = dayPopRef.current;
        if (!pop)
            return;
        const ro = new ResizeObserver(() => placeDay());
        ro.observe(pop);
        return () => ro.disconnect();
    }, []);
    useEffect(() => {
        const pop = dayPopRef.current;
        if (!dayPop || !pop)
            return;
        const outside = (target: EventTarget | null) => target instanceof Element && !pop.contains(target) && !target.closest("[data-day-opener],dialog[open]");
        let pressed = false;
        const down = (e: PointerEvent) => { pressed = outside(e.target); };
        const up = (e: PointerEvent) => {
            const was = pressed;
            pressed = false;
            if (was && outside(e.target) && !treeDragJustEnded() && pop.matches(":popover-open"))
                pop.hidePopover();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || !pop.matches(":popover-open") || pop.querySelector(":popover-open"))
                return;
            e.preventDefault();
            pop.hidePopover();
        };
        document.addEventListener("pointerdown", down, true);
        document.addEventListener("pointerup", up, true);
        document.addEventListener("keydown", key);
        return () => { document.removeEventListener("pointerdown", down, true); document.removeEventListener("pointerup", up, true); document.removeEventListener("keydown", key); };
    }, [dayPop]);
    const [over, setOver] = useState<string | null>(null);
    const today = toYmd(new Date());
    useEffect(() => {
        const box = calRef.current?.querySelector<HTMLElement>(".tc-days"), cell = box?.querySelector<HTMLElement>(".tc-day.today");
        if (mode !== "month" || !box || !cell)
            return;
        const b = box.getBoundingClientRect(), c = cell.getBoundingClientRect();
        if (c.top < b.top || c.bottom > b.bottom)
            box.scrollTop += c.top - b.top;
    }, [mode, anchor]);
    const childrenOf = useMemo(() => {
        const map = new Map<string, Item[]>();
        for (const item of items)
            if (item.parentId)
                map.set(item.parentId, [...(map.get(item.parentId) ?? []), item]);
        for (const list of map.values())
            list.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
        return map;
    }, [items]);
    const byDay = useMemo(() => {
        const map = new Map<string, Item[]>();
        for (const item of items) {
            if (!item.dueAt)
                continue;
            const key = toYmd(new Date(item.dueAt * 1000));
            map.set(key, [...(map.get(key) ?? []), item]);
        }
        for (const [key, list] of map) {
            const here = new Set(list.map(t => t.id)), ordered: Item[] = [];
            const walk = (t: Item) => {
                ordered.push(t);
                for (const kid of childrenOf.get(t.id) ?? [])
                    if (here.has(kid.id))
                        walk(kid);
            };
            list.filter(t => !t.parentId || !here.has(t.parentId))
                .sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId) || a.position - b.position || a.id.localeCompare(b.id)).forEach(walk);
            map.set(key, ordered);
        }
        return map;
    }, [items, childrenOf]);
    const rootsOn = (day: string) => { const list = byDay.get(day) ?? []; return list.filter(t => !t.parentId || !list.some(p => p.id === t.parentId)); };
    const { weekStart } = useTodoPrefs();
    const undated = useMemo(() => items.filter(item => !item.dueAt && (!item.parentId || !items.some(p => p.id === item.parentId))), [items]);
    const away = useRef(false);
    const stepBack = () => { away.current = false; dayPopRef.current?.removeAttribute("data-drag-away"); };
    const adopt = (rootId: string, rows: Item[], day: string | null) => {
        const root = rows.find(t => t.id === rootId);
        if (root && (root.dueAt ? toYmd(new Date(root.dueAt * 1000)) : null) !== day)
            return onMove(root, day);
    };
    const outside = (x: number, y: number, id: string, from: {
        id: string;
        name: string;
    } | null): TreeOutside | null => {
        const pop = dayPopRef.current;
        if (tree.session.current && pop && !away.current && pop.matches(":popover-open")) {
            const r = pop.getBoundingClientRect();
            if (Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) < STEP_ASIDE)
                return null;
            away.current = true;
            pop.setAttribute("data-drag-away", "");
        }
        const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day-key]");
        if (!cell || !canEdit || !tcRef.current?.contains(cell))
            return null;
        const key = cell.dataset.dayKey!, day = key === "none" ? null : key;
        const bounds = cell.getBoundingClientRect();
        const marker = { host: tcRef.current!, rect: { left: bounds.left + 5, right: bounds.right - 5, top: bounds.bottom - 3, bottom: bounds.bottom - 1 } };
        const mark = { marker, enter: () => setOver(key), leave: () => setOver(o => o === key ? null : o) };
        if (from && from.id !== drag.tool?.id) {
            const last = day ? rootsOn(day).filter(t => !t.parentId).at(-1) : undefined;
            return { key, ...mark, label: `${drag.tool?.name ?? "this list"} · ${day ? shortDay(day) : "No date"}`,
                target: drag.normalizeDrop?.({ id: last?.id ?? "", below: !!last, placement: {}, parentId: null }) ?? { id: last?.id ?? "", below: !!last, placement: {}, parentId: null },
                copyAt: day ? Math.floor(new Date(`${day}T23:59:00`).getTime() / 1000) : null,
                landed: (rootId: string, _target: TreeDrop, rows: Item[]) => adopt(rootId, rows, day) };
        }
        const item = items.find(t => t.id === id);
        if (!item)
            return null;
        const noop = (item.dueAt ? toYmd(new Date(item.dueAt * 1000)) : null) === day;
        return { key, noop, marker, label: day ? shortDay(day) : "No date", ...(noop ? {} : mark),
            drop: async () => (await onMove(item, day)) !== false };
    };
    const realAnchor = (id: string, target: TreeDrop): TreeDrop => {
        if (target.parentId !== null || !target.id || !dayPop)
            return target;
        const anchorTask = items.find(t => t.id === target.id);
        if (!anchorTask?.parentId)
            return target;
        const shown = rootsOn(dayPop).filter(t => t.id !== id), at = shown.findIndex(t => t.id === anchorTask.id) + Number(target.below);
        const before = shown.slice(0, at).reverse().find(t => !t.parentId), after = shown.slice(at).find(t => !t.parentId);
        return { ...target, id: before?.id ?? after?.id ?? "", below: !!before };
    };
    const tree = useTreeDrag({
        ...drag, root: dayPopRef, outside,
        normalizeDrop: target => { const resolved = realAnchor("", target); return drag.normalizeDrop?.(resolved) ?? resolved; },
        copyAt: dayPop ? Math.floor(new Date(`${dayPop}T23:59:00`).getTime() / 1000) : undefined,
        landed: (rootId, target, rows) => {
            if (dayPop && !target.parentId)
                return adopt(rootId, rows, dayPop);
        },
        onStart: () => { stepBack(); drag.onStart(); },
        onEnd: () => { stepBack(); drag.onEnd(); placeDay(); },
        onDrop: async (id, target) => {
            const parent = target.parentId;
            if (parent)
                setOpenSubs(old => old.has(parent) ? old : new Set(old).add(parent));
            const moved = await drag.onDrop(id, realAnchor(id, target));
            if (!moved)
                return false;
            return !dayPop || !!parent || (await adopt(id, items, dayPop)) !== false;
        },
        onSetCollapsed: (id, closed) => flushSync(() => setOpenSubs(old => {
            const next = new Set(old);
            if (closed)
                next.delete(id);
            else
                next.add(id);
            return next;
        })),
    });
    const gridTree = useTreeDrag({ ...drag, root: tcRef, outside, outsideOnly: true,
        scope: `${drag.scope}:calendar-grid:${mode}:${anchor.getTime()}` });
    const days = useMemo(() => {
        if (mode === "week") {
            const from = weekOf(anchor, weekStart);
            return Array.from({ length: 7 }, (_, i) => addDays(from, i));
        }
        const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1), start = weekOf(first, weekStart);
        const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
        const weeks = Math.ceil(((last.getTime() - start.getTime()) / 86400000 + 1) / 7);
        return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
    }, [mode, anchor, weekStart]);
    const step = (direction: -1 | 1) => setAnchor(a => mode === "week" ? addDays(a, 7 * direction) : new Date(a.getFullYear(), a.getMonth() + direction, 1));
    const switchMode = (next: "month" | "week") => {
        setMode(next);
        setDayPop(null);
        try {
            localStorage.setItem("itsha-calendar-mode", next);
        }
        catch { }
    };
    const title = mode === "month"
        ? formatDate(anchor, { month: "long", year: "numeric" })
        : (() => {
            const a = days[0], b = days[6];
            const same = a.getMonth() === b.getMonth();
            return `${formatDate(a, { day: "numeric", ...(same ? {} : { month: "short" }) })} – ${formatDate(b, { day: "numeric", month: "short", year: "numeric" })}`;
        })();
    const pickDay = (e: ReactMouseEvent<HTMLElement>) => {
        const hit = e.target as Element;
        if (treeDragJustEnded() || (hit.closest(".tc-task") && !hit.closest("[data-day-opener]")))
            return;
        const key = hit.closest<HTMLElement>(".tc-day[data-day-key]")?.dataset.dayKey;
        if (key)
            onPickDay(key);
    };
    const chip = (item: Item, day: string | null) => {
        const done = isDone(item), late = !done && !!item.dueAt && toYmd(new Date(item.dueAt * 1000)) < today;
        const kids = childrenOf.get(item.id) ?? [], steps = stepCounts?.get(item.id);
        const total = steps?.total ?? kids.length, finished = steps?.done ?? kids.filter(isDone).length;
        const count = <><WIcon d="M9 5l7 7-7 7"/>{finished}/{total}</>;
        return <div key={item.id} className={`tc-task p${item.priority ?? 0}${done ? " done" : ""}${late ? " late" : ""}`} title={item.text} data-list-row="" data-id={item.id} data-list-depth="0" data-list-done={done ? 'true' : undefined} onPointerDown={canEdit ? e => gridTree.drag(e, item.id) : undefined} onClickCapture={e => {
                if (gridTree.consumeClick()) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}>
      <button type="button" className="tc-tick" aria-label={`${done ? "Mark not done" : "Complete"}: ${item.text}`} aria-pressed={done} disabled={!canEdit} onClick={() => onToggle(item)}>{done && <WIcon d="M5 12l5 5L20 7"/>}</button>
      <button type="button" className="tc-name" data-list-text="" onPointerDown={canEdit ? e => gridTree.pull(e, item.id) : undefined} onClick={() => onOpen(item)}>{item.text}</button>
      {total > 0 && (day
                ? <button type="button" className="tc-subs" data-day-opener="" aria-haspopup="dialog" title="Subtasks — open this day's list" aria-label={`${item.text}: ${finished} of ${total} ${total === 1 ? "subtask" : "subtasks"} done. Open ${shortDay(day)}`} onClick={e => openDay(day, e.currentTarget, item.id)}>{count}</button>
                : <span className="tc-subs" role="img" aria-label={`${finished} of ${total} ${total === 1 ? "subtask" : "subtasks"} done`}>{count}</span>)}
    </div>;
    };
    const popRow = (item: Item, depth: number, shownParent: string | null): ReactNode => {
        const done = isDone(item), kids = childrenOf.get(item.id) ?? [], open = openSubs.has(item.id);
        const due = item.dueAt ? toYmd(new Date(item.dueAt * 1000)) : "";
        return <div key={item.id} className="tc-pgroup" data-list-row="" data-id={item.id} data-parent={shownParent ?? ""} data-list-depth={depth} data-list-children={kids.length ? "true" : "false"} data-list-done={done ? "true" : undefined} onClickCapture={e => {
                if (tree.consumeClick()) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}>
      <div className={`tc-prow p${item.priority ?? 0}${done ? " done" : ""}${depth ? " sub" : ""}`} data-list-card="" data-list-drag-surface="" role="group" aria-label={item.text} tabIndex={canEdit ? 0 : undefined} aria-keyshortcuts={canEdit ? "Space Enter ArrowUp ArrowDown ArrowLeft ArrowRight Escape" : undefined} onPointerDown={canEdit ? e => tree.drag(e, item.id) : undefined} onKeyDown={canEdit ? e => {
                if (e.target === e.currentTarget)
                    tree.keyGrab(e, item.id);
            } : undefined}>
        <button type="button" className="tc-tick" aria-label={`${done ? "Mark not done" : "Complete"}: ${item.text}`} aria-pressed={done} disabled={!canEdit} onClick={() => onToggle(item)}>{done && <WIcon d="M5 12l5 5L20 7"/>}</button>
        <button type="button" className="tc-pname" data-list-text="" onPointerDown={canEdit ? e => tree.pull(e, item.id) : undefined} onClick={() => { dayPopRef.current?.hidePopover(); onOpen(item); }}>{item.text}</button>
        {kids.length > 0 && <button type="button" className="tc-psubs-toggle" data-list-head="" aria-expanded={open} aria-controls={`tc-subs-${item.id}`} aria-label={`${open ? "Hide" : "Show"} subtasks of ${item.text}`} onClick={() => setOpenSubs(old => {
                    const next = new Set(old);
                    if (next.has(item.id))
                        next.delete(item.id);
                    else
                        next.add(item.id);
                    return next;
                })}>
          <WIcon d="M9 5l7 7-7 7"/><span>{stepCounts?.get(item.id)?.done ?? kids.filter(isDone).length}/{stepCounts?.get(item.id)?.total ?? kids.length}</span></button>}
        {canEdit && <DatePicker value={due} label={`Deadline for ${item.text}`} className="wt-due-pick tc-pdate" counts={counts} onChange={v => onMove(item, v || null)}/>}
      </div>
      {kids.length > 0 && <div className="tc-psubs-lane" data-list-lane={stepLaneKey(item.id)} data-list-parent={item.id} data-placement="{}" data-lane-label={`Subtasks of ${item.text}`}>
        <div id={`tc-subs-${item.id}`} className="tc-psubs" data-list-kids="" hidden={!open}>{kids.map(k => popRow(k, depth + 1, item.id))}</div>
      </div>}
    </div>;
    };
    const weekdays = days.slice(0, 7).map(d => formatDate(d, { weekday: "short" }));
    const fit = useMonthFit(calRef, mode === "month", compact, days.length / 7, moreAt);
    return <div ref={tcRef} className={`tc tc-${mode}${compact ? " tc-compact" : ""}${noDateOpen ? " tc-with-nodate" : ""}`}>
    <span className="list-drag-status" role="status" aria-live="polite" aria-atomic="true">{tree.message}</span>
    <div className="tc-bar">
      <button type="button" className="tc-today" onClick={() => setAnchor(startOfDay(new Date()))}>Today</button>
      <div className="tc-nav">
        <button type="button" aria-label={mode === "week" ? "Previous week" : "Previous month"} onClick={() => step(-1)}><WIcon d="M15 5l-7 7 7 7"/></button>
        <button type="button" aria-label={mode === "week" ? "Next week" : "Next month"} onClick={() => step(1)}><WIcon d="M9 5l7 7-7 7"/></button>
      </div>
      <h3 className="tc-title" aria-live="polite">{title}</h3>
      <div className="tc-modes" role="radiogroup" aria-label="Calendar range">
        {(["month", "week"] as const).map(m => <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? "on" : undefined} onClick={() => switchMode(m)}>{m === "month" ? "Month" : "Week"}</button>)}
      </div>
      <button type="button" className={`tc-nodate-toggle${noDateOpen ? " on" : ""}${over === "none" && !noDateOpen ? " over" : ""}`} aria-expanded={noDateOpen} data-day-key={noDateOpen ? undefined : "none"} onClick={() => setNoDateOpen(o => !o)}>
        <WIcon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM6 18 18 6"/>No date{undated.length > 0 && <span>{undated.length}</span>}
      </button>
    </div>
    <div className="tc-body">
      <div ref={calRef} className="tc-cal" role="grid" aria-label={title}>
        <div className="tc-head" role="row">{weekdays.map((w, i) => <span key={i} role="columnheader">{w}</span>)}</div>
        <div className="tc-days" onClick={canEdit ? pickDay : undefined}>
          {days.map(d => {
            const key = toYmd(d), list = byDay.get(key) ?? [], roots = rootsOn(key), outside = mode === "month" && d.getMonth() !== anchor.getMonth();
            const open = mode === "week", shown = open ? roots.length : chipsShown(roots.length, fit), visible = roots.slice(0, shown);
            const long = formatDate(d, { weekday: "long", day: "numeric", month: "long" });
            const num = <>{mode === "week" && <small>{formatDate(d, { weekday: "short" })} </small>}{d.getDate()}</>;
            const cls = `tc-day${key === today ? " today" : ""}${outside ? " out" : ""}${[0, 6].includes(d.getDay()) ? " wkend" : ""}${over === key ? " over" : ""}${key < today ? " past" : ""}${key === activeDay ? " on" : ""}`;
            if (compact)
                return <div key={key} role="gridcell" className={cls} aria-selected={canEdit ? key === activeDay : undefined} data-day-key={key}>
              <button type="button" className="tc-cellbtn" data-day-opener="" aria-haspopup="dialog" aria-label={`${long}${list.length ? ` · ${list.length} ${lines(list.length)}` : ""}`} onClick={e => {
                        if (!treeDragJustEnded())
                            openDay(key, e.currentTarget);
                    }}>
                <span className="tc-num">{d.getDate()}</span>
                <span className="tc-dots" aria-hidden="true">
                  {roots.slice(0, 3).map(t => <i key={t.id} className={`p${t.priority ?? 0}${isDone(t) ? " done" : ""}`}/>)}
                  {roots.length > 3 && <em>+{roots.length - 3}</em>}
                </span>
              </button>
            </div>;
            return <div key={key} role="gridcell" className={cls} aria-label={long} aria-selected={canEdit ? key === activeDay : undefined} data-day-key={key}>
              <div className="tc-daybar">
                
                {list.length ? <button type="button" className="tc-num" data-day-opener="" aria-haspopup="dialog" title="Open this day's list" aria-label={`Open ${long} · ${list.length} ${lines(list.length)}`} onClick={e => openDay(key, e.currentTarget)}>{num}</button>
                    : <span className="tc-num">{num}</span>}
                <span className="tc-dayacts">
                  {list.length > 0 && <button type="button" className="tc-open" data-day-opener="" tabIndex={-1} aria-hidden="true" title="Open this day's list" onClick={e => { const at = e.currentTarget.closest(".tc-daybar")?.querySelector<HTMLElement>(".tc-num"); openDay(key, at ?? e.currentTarget); }}>
                    <WIcon d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></button>}
                  {canEdit && <button type="button" className="tc-add" aria-label={`Add ${a1} on ${long}`} onClick={() => onAddOn(key)}><WIcon d="M12 5v14M5 12h14"/></button>}
                </span>
              </div>
              <div className="tc-tasks">
                {visible.map(t => chip(t, key))}
                {!open && roots.length > shown && <button type="button" className="tc-more" data-day-opener="" aria-haspopup="dialog" aria-label={`Show all ${list.length} ${noun[1]} on ${long}`} onClick={e => openDay(key, e.currentTarget)}>{roots.length - shown} more</button>}
              </div>
            </div>;
        })}
        </div>
        
        {mode === "month" && !compact && <div className="tc-day tc-fitprobe" aria-hidden="true">
          <div className="tc-daybar"><button type="button" className="tc-num" tabIndex={-1}>30</button></div>
          <div className="tc-tasks"><div className="tc-task"><button type="button" className="tc-tick" tabIndex={-1}/><button type="button" className="tc-name" tabIndex={-1}>Task</button></div>
            <button type="button" className="tc-more" tabIndex={-1}>9 more</button></div>
        </div>}
      </div>
      
      <div ref={dayPopRef} popover="manual" role="dialog" className="tc-daypop" aria-label={dayPop ? `${noun[1][0].toUpperCase()}${noun[1].slice(1)} on ${dayPop}` : `${noun[1][0].toUpperCase()}${noun[1].slice(1)}`} data-list-lane="day" data-placement="{}" data-lane-label={dayPop ? shortDay(dayPop) : "Day"} onToggle={e => {
            if ((e as unknown as ToggleEvent).newState === "closed") {
                tree.cancel();
                setDayPop(null);
                if (!keepFocus.current)
                    dayAnchor.current?.focus({ preventScroll: true });
                keepFocus.current = false;
            }
        }}>
        {dayPop && (() => {
            const d = new Date(`${dayPop}T12:00`), list = byDay.get(dayPop) ?? [];
            return <>
          <div className="tc-daypop-head"><strong>{formatDate(d, { weekday: "long", day: "numeric", month: "short" })}</strong>
            <span>{list.length} {lines(list.length)}</span>
            <button type="button" aria-label="Close" onClick={() => dayPopRef.current?.hidePopover()}><WIcon d="M6 6l12 12M18 6L6 18"/></button></div>
          <div className="tc-daypop-list">
            {rootsOn(dayPop).map(t => popRow(t, 0, null))}
            {canEdit && <div className="tc-daypop-end" data-list-end="" aria-hidden="true"/>}
          </div>
          {canEdit && <button type="button" className="tc-daypop-add" onClick={() => {
                        keepFocus.current = true;
                        const day = dayPop;
                        dayPopRef.current?.hidePopover();
                        onAddOn(day);
                    }}><WIcon d="M12 5v14M5 12h14"/>Add {a1} on this day</button>}
        </>;
        })()}
      </div>
      {noDateOpen && <aside className={`tc-nodate${over === "none" ? " over" : ""}`} aria-label={`${noun[1][0].toUpperCase()}${noun[1].slice(1)} with no date`} data-day-key="none">
        <h4>No date <span>{undated.length}</span></h4>
        {undated.length ? <div className="tc-tasks">{undated.map(t => chip(t, null))}</div>
                : <p>Every {noun[0]} has a date. Drag one here to clear it.</p>}
      </aside>}
    </div>
  </div>;
}

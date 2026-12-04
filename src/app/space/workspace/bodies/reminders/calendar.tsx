"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { nextOccurrence, scheduleWords, type ReminderItem as Item } from "./schedule.ts";
import { dayOfMonthIn } from "../../list-data.ts";
import { toYmd } from "../../DatePicker.tsx";
import { WIcon } from "../../WIcon.tsx";
import { boundPanelPopover } from "../../panel-popover.ts";
import { CHROME } from "../../icons.ts";
import { treeDragJustEnded, useTreeDrag, type TreeDragOptions, type TreeOutside } from "../useTreeDrag.ts";
import { chipsShown, useMonthFit } from "../calendar-fit.ts";
import { compareReminders } from "../../reminder-order.ts";
import { clockOf, dayOnly } from "./when.ts";
import "../todo-calendar.css";
import "./calendar.css";
export type Occurrence = {
    key: string;
    it: Item;
    at: number;
    kind: "due" | "late" | "done" | "skipped" | "future";
};
export type ReminderRowDrag = Pick<ReturnType<typeof useTreeDrag>, "drag" | "pull" | "keyGrab" | "consumeClick">;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const weekOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const keyOfAt = (at: number) => toYmd(new Date(at * 1000));
const dateOf = (key: string) => new Date(`${key}T12:00`);
const dayTitle = (key: string) => key === "none" ? "No date" : dateOf(key).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" });
const historical = (o: Occurrence) => (o.kind === "done" || o.kind === "skipped") && o.key.includes(":h");
const repeatLabel = (item: Item) => scheduleWords(item) || "Repeats";
export function occurrencesIn(items: Item[], from: number, to: number, now: number): Occurrence[] {
    const out: Occurrence[] = [];
    for (const it of items) {
        if (it.dueAt && it.dueAt >= from && it.dueAt < to)
            out.push({ key: `${it.id}:${it.dueAt}`, it, at: it.dueAt, kind: it.done ? (it.occurrenceLog?.at(-1)?.state === "skipped" ? "skipped" : "done") : it.dueAt < now ? "late" : "due" });
        const log = it.occurrenceLog?.filter(e => e.state === "done") ?? [];
        const completed = [...log.map(e => e.at), ...(it.history ?? []).filter(t => !log.some(e => e.recordedAt === t))];
        for (const t of completed)
            if (t >= from && t < to && !(it.done && t === it.dueAt))
                out.push({ key: `${it.id}:h${t}`, it, at: t, kind: "done" });
        for (const t of it.skips ?? [])
            if (t >= from && t < to && !(it.done && t === it.dueAt))
                out.push({ key: `${it.id}:hs${t}`, it, at: t, kind: "skipped" });
        if (it.repeat && it.dueAt && !it.done) {
            let cursor = Math.max(it.dueAt, from - 1);
            if (it.repeatRule?.afterCompletion)
                continue;
            const dom = it.dom ?? dayOfMonthIn(it.anchor ?? it.dueAt, it.timeZone ?? undefined);
            for (let n = 0; n < 64; n++) {
                const next = nextOccurrence(it.anchor ?? it.dueAt, it.repeat, cursor, it.timeZone ?? undefined, dom, it.every, it.repeatRule, (it.seriesCount ?? 0) + n + 1);
                if (next === null || !Number.isFinite(next) || next <= cursor || next >= to)
                    break;
                if (next > it.dueAt && next >= from)
                    out.push({ key: `${it.id}:f${next}`, it, at: next, kind: "future" });
                cursor = next;
            }
        }
    }
    return out.sort((a, b) => a.at - b.at);
}
export function ReminderCalendar({ items, now, month, picked, onMonth, onPick, onAddOn, onMove, newReminderAt, onClose, canEdit, dateOnly, row, drag, doneWord = "Done" }: {
    items: Item[];
    now: number;
    month: Date;
    picked: string | null;
    canEdit: boolean;
    dateOnly: boolean;
    onMonth: (m: Date) => void;
    onPick: (key: string, day: Date) => void;
    onAddOn: (day: Date | null) => void;
    onMove: (item: Item, day: Date) => Promise<boolean>;
    onClose: () => void;
    newReminderAt: (day: Date) => number;
    doneWord?: string;
    row: (item: Item, controller: ReminderRowDrag) => ReactNode;
    drag: Omit<TreeDragOptions, "root" | "outside">;
}) {
    const [mode, setMode] = useState<"month" | "week">(() => {
        try {
            return localStorage.getItem("itsha-reminder-calendar-mode") === "week" ? "week" : "month";
        }
        catch {
            return "month";
        }
    });
    const [dayPop, setDayPop] = useState<string | null>(null);
    const [width, setWidth] = useState(0), [coarse, setCoarse] = useState(false);
    const [over, setOver] = useState<string | null>(null);
    const root = useRef<HTMLDivElement>(null), cal = useRef<HTMLDivElement>(null), popup = useRef<HTMLDivElement>(null);
    const opener = useRef<HTMLElement | null>(null), keepFocus = useRef(false), away = useRef(false);
    const today = keyOfAt(now);
    const compact = mode === "month" && width > 0 && width < (coarse ? 600 : 480);
    const moreAt = width > 0 && width < 560 ? 1 : 3;
    const days = useMemo(() => {
        if (mode === "week") {
            const start = weekOf(month);
            return Array.from({ length: 7 }, (_, i) => addDays(start, i));
        }
        const first = new Date(month.getFullYear(), month.getMonth(), 1), start = weekOf(first);
        const count = Math.ceil((((first.getDay() + 6) % 7) + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7;
        return Array.from({ length: count }, (_, i) => addDays(start, i));
    }, [month, mode]);
    const fit = useMonthFit(cal, mode === "month", compact, days.length / 7, moreAt);
    const from = days[0].getTime() / 1000, to = addDays(days[days.length - 1], 1).getTime() / 1000;
    const occurrences = useMemo(() => occurrencesIn(items, from, to, now), [items, from, to, now]);
    const byDay = useMemo(() => {
        const map = new Map<string, Occurrence[]>();
        for (const o of occurrences) {
            const key = keyOfAt(o.at);
            map.set(key, [...(map.get(key) ?? []), o]);
        }
        return map;
    }, [occurrences]);
    const undated = items.filter(it => !it.dueAt);
    const selected = dayPop && dayPop !== "none" ? byDay.get(dayPop) ?? [] : [];
    const real = dayPop === "none" ? undated : [...new Map(selected.filter(o => o.kind !== "future" && !historical(o)).map(o => [o.it.id, o.it])).values()];
    const projected = selected.filter(o => o.kind === "future" || historical(o));
    useEffect(() => {
        const el = cal.current;
        if (!el)
            return;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        const pointer = window.matchMedia("(pointer: coarse)");
        const update = () => setCoarse(pointer.matches);
        observer.observe(el);
        update();
        pointer.addEventListener("change", update);
        return () => { observer.disconnect(); pointer.removeEventListener("change", update); };
    }, []);
    const placePopup = () => {
        const pop = popup.current;
        if (!pop?.matches(":popover-open") || pop.classList.contains("list-dragging"))
            return;
        const anchor = opener.current;
        const bounds = anchor?.isConnected ? boundPanelPopover(pop, anchor) : null;
        const box = pop.getBoundingClientRect();
        const vw = window.visualViewport?.width ?? window.innerWidth, vh = window.visualViewport?.height ?? window.innerHeight;
        const r = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
        const left = bounds ? Math.max(bounds.left, Math.min(r?.left ?? box.left, bounds.right - box.width))
            : Math.max(8, Math.min(box.left, vw - box.width - 8));
        const below = r ? r.bottom + 6 : box.top, above = r ? r.top - box.height - 6 : box.top;
        pop.style.left = `${left}px`;
        pop.style.top = `${Math.max(8, below + box.height <= vh - 8 ? below : above >= 8 ? above : vh - box.height - 8)}px`;
    };
    const stepBack = () => { away.current = false; popup.current?.removeAttribute("data-drag-away"); };
    const outside = (x: number, y: number, id: string, source: {
        id: string;
        name: string;
    } | null): TreeOutside | null => {
        const pop = popup.current;
        if (tree.session.current && pop?.matches(":popover-open") && !away.current) {
            const r = pop.getBoundingClientRect();
            if (Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) < 24)
                return null;
            away.current = true;
            pop.setAttribute("data-drag-away", "");
        }
        if (!canEdit || !drag.tool || !source)
            return null;
        const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-reminder-day]");
        if (!cell || !root.current?.contains(cell))
            return null;
        const key = cell.dataset.reminderDay!;
        const bounds = cell.getBoundingClientRect();
        const marker = { host: root.current!, rect: { left: bounds.left + 5, right: bounds.right - 5, top: bounds.bottom - 3, bottom: bounds.bottom - 1 } };
        if (source.id !== drag.tool.id) {
            return { key, marker, label: `${drag.tool.name} · ${dayTitle(key)}`,
                target: { id: "", below: false, placement: {}, parentId: null },
                copyAt: key === "none" ? null : newReminderAt(dateOf(key)),
                enter: () => setOver(key), leave: () => setOver(old => old === key ? null : old) };
        }
        if (key === "none")
            return null;
        const item = items.find(it => it.id === id);
        if (!item)
            return null;
        const noop = !!item.dueAt && keyOfAt(item.dueAt) === key;
        return { key, noop, marker, label: dayTitle(key),
            enter: () => {
                if (!noop)
                    setOver(key);
            }, leave: () => setOver(old => old === key ? null : old),
            drop: () => onMove(item, dateOf(key)) };
    };
    const tree = useTreeDrag({ ...drag, root: popup, outside, ownDrops: true,
        scope: `${drag.scope}:${dayPop ?? "closed"}`,
        acceptDrop: (id, target) => {
            const source = items.find(it => it.id === id);
            return !!source && (dayPop === 'none' ? !source.dueAt : !!source.dueAt && keyOfAt(source.dueAt) === dayPop) && drag.acceptDrop?.(id, target) !== false;
        },
        copyAt: dayPop === "none" ? null : dayPop ? newReminderAt(dateOf(dayPop)) : undefined,
        onStart: () => { stepBack(); drag.onStart(); },
        onEnd: () => { stepBack(); drag.onEnd(); placePopup(); },
    });
    const gridTree = useTreeDrag({ ...drag, root, outside, outsideOnly: true,
        scope: `${drag.scope}:calendar-grid:${mode}:${month.getTime()}` });
    const close = () => popup.current?.hidePopover();
    const openDay = (key: string, anchor: HTMLElement) => {
        if (treeDragJustEnded())
            return;
        tree.cancel();
        opener.current = anchor;
        keepFocus.current = false;
        flushSync(() => {
            onClose();
            setDayPop(key);
            if (key !== "none")
                onPick(key, dateOf(key));
        });
        popup.current?.showPopover();
        if (popup.current)
            popup.current.scrollTop = 0;
        placePopup();
        popup.current?.focus({ preventScroll: true });
    };
    const addOn = (key: string) => {
        keepFocus.current = true;
        close();
        onAddOn(key === "none" ? null : dateOf(key));
    };
    useLayoutEffect(() => { placePopup(); });
    useEffect(() => {
        const pop = popup.current;
        if (!pop || !dayPop)
            return;
        const observer = new ResizeObserver(placePopup);
        observer.observe(pop);
        const outsidePop = (target: EventTarget | null) => target instanceof Element && !pop.contains(target)
            && !target.closest("[data-reminder-day-opener],dialog[open],[popover]:popover-open");
        let pressed = false;
        const down = (e: PointerEvent) => { pressed = outsidePop(e.target); };
        const up = (e: PointerEvent) => {
            const startedOutside = pressed;
            pressed = false;
            if (startedOutside && outsidePop(e.target) && !treeDragJustEnded() && !tree.session.current)
                pop.hidePopover();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || tree.session.current || pop.querySelector(":popover-open"))
                return;
            e.preventDefault();
            pop.hidePopover();
        };
        document.addEventListener("pointerdown", down, true);
        document.addEventListener("pointerup", up, true);
        document.addEventListener("keydown", key);
        window.addEventListener("resize", placePopup);
        window.addEventListener("scroll", placePopup, true);
        return () => {
            observer.disconnect();
            document.removeEventListener("pointerdown", down, true);
            document.removeEventListener("pointerup", up, true);
            document.removeEventListener("keydown", key);
            window.removeEventListener("resize", placePopup);
            window.removeEventListener("scroll", placePopup, true);
        };
    }, [dayPop]);
    const step = (direction: number) => { close(); onMonth(mode === "week" ? addDays(month, direction * 7) : new Date(month.getFullYear(), month.getMonth() + direction, 1)); };
    const title = mode === "month" ? month.toLocaleDateString([], { month: "long", year: "numeric" })
        : `${days[0].toLocaleDateString([], { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}`;
    const timeLabel = (o: Occurrence) => dateOnly || dayOnly(o.at) ? "Any time" : clockOf(o.at);
    const chip = (o: Occurrence, key: string) => <button key={o.key} type="button" className={`rmc-chip ${o.kind}`} data-reminder-day-opener="" aria-haspopup="dialog" data-list-row={!historical(o) && o.kind !== 'future' ? '' : undefined} data-id={o.it.id} data-list-depth="0" onPointerDown={canEdit && !historical(o) && o.kind !== 'future' ? e => gridTree.pull(e, o.it.id) : undefined} onClickCapture={e => {
            if (gridTree.consumeClick()) {
                e.preventDefault();
                e.stopPropagation();
            }
        }} title={`${o.it.text} · ${timeLabel(o)}${o.kind === "future" ? ` · ${repeatLabel(o.it)}` : o.kind === "done" ? ` · ${doneWord.toLowerCase()}` : o.kind === "skipped" ? " · skipped" : ""}`} onClick={e => openDay(key, e.currentTarget)}>
    <span data-list-text="">{o.it.text}</span><small>{o.kind === "skipped" ? "Skipped · " : historical(o) ? `${doneWord} · ` : ""}{timeLabel(o)}{o.it.repeat && !historical(o) && <WIcon d="M3 7h12a5 5 0 0 1 5 5M3 7l4-4M3 7l4 4M21 17H9a5 5 0 0 1-5-5m17 5-4-4m4 4-4 4"/>}</small>
  </button>;
    return <div ref={root} className={`tc rmc tc-${mode}${compact ? " tc-compact" : ""}`}>
    <span className="rmc-status" role="status" aria-live="polite" aria-atomic="true">{tree.message}</span>
    <div className="tc-bar">
      <button type="button" className="tc-today" onClick={() => { close(); const d = new Date(now * 1000); onMonth(d); onPick(today, d); }}>Today</button>
      <div className="tc-nav"><button type="button" aria-label={`Previous ${mode}`} onClick={() => step(-1)}><WIcon d={CHROME.back}/></button>
        <button type="button" aria-label={`Next ${mode}`} onClick={() => step(1)}><WIcon d={CHROME.forward}/></button></div>
      <h3 className="tc-title" aria-live="polite">{title}</h3>
      <div className="tc-modes" role="radiogroup" aria-label="Calendar range">{(["month", "week"] as const).map(value => <button key={value} type="button" role="radio" aria-checked={mode === value} className={mode === value ? "on" : undefined} onClick={() => {
                close();
                setMode(value);
                try {
                    localStorage.setItem("itsha-reminder-calendar-mode", value);
                }
                catch { }
            }}>{value === "month" ? "Month" : "Week"}</button>)}</div>
      <button type="button" className={`tc-nodate-toggle${dayPop === "none" ? " on" : ""}${over === "none" ? " over" : ""}`} data-reminder-day="none" data-reminder-day-opener="" aria-haspopup="dialog" aria-expanded={dayPop === "none"} onClick={e => openDay("none", e.currentTarget)}><WIcon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM6 18 18 6"/>No date{undated.length > 0 && <span>{undated.length}</span>}</button>
    </div>
    <div className="tc-body"><div ref={cal} className="tc-cal" role="grid" aria-label={title}>
      <div className="tc-head" role="row">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => <span key={day} role="columnheader">{day}</span>)}</div>
      <div className="tc-days">{days.map(day => {
            const key = toYmd(day), list = byDay.get(key) ?? [], long = day.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
            const shown = mode === "week" ? list.length : chipsShown(list.length, fit), visible = list.slice(0, shown);
            const label = `${long} · ${list.length} ${list.length === 1 ? "reminder" : "reminders"}`;
            return <div key={key} role="gridcell" aria-label={long} aria-selected={picked === key} data-reminder-day={key} className={`tc-day${key === today ? " today" : ""}${mode === "month" && day.getMonth() !== month.getMonth() ? " out" : ""}${[0, 6].includes(day.getDay()) ? " wkend" : ""}${picked === key ? " on" : ""}${over === key ? " over" : ""}`} onClick={e => {
                    if (e.target === e.currentTarget)
                        openDay(key, e.currentTarget);
                }}>
          {compact ? <button type="button" className="tc-cellbtn" data-reminder-day-opener="" aria-haspopup="dialog" aria-label={label} onClick={e => openDay(key, e.currentTarget)}>
            <span className="tc-num">{day.getDate()}</span><span className="tc-dots" aria-hidden="true">{list.slice(0, 3).map(o => <i key={o.key} className={o.kind}/>)}{list.length > 3 && <em>+{list.length - 3}</em>}</span>
          </button> : <>
            <div className="tc-daybar"><button type="button" className="tc-num" data-reminder-day-opener="" aria-haspopup="dialog" aria-label={`Open ${label}`} onClick={e => openDay(key, e.currentTarget)}>
              {mode === "week" && <small>{day.toLocaleDateString([], { weekday: "short" })}</small>}{day.getDate()}</button>
              {canEdit && <button type="button" className="tc-add" aria-label={`Add a reminder on ${long}`} onClick={() => addOn(key)}><WIcon d={CHROME.plus}/></button>}</div>
            <div className="tc-tasks">{visible.map(o => chip(o, key))}{mode === "month" && list.length > shown &&
                        <button type="button" className="tc-more" data-reminder-day-opener="" aria-haspopup="dialog" aria-label={`Show all ${list.length} reminders on ${long}`} onClick={e => openDay(key, e.currentTarget)}>{list.length - shown} more</button>}</div>
          </>}
        </div>;
        })}</div>
      
      {mode === "month" && !compact && <div className="tc-day tc-fitprobe" aria-hidden="true">
        <div className="tc-daybar"><button type="button" className="tc-num" tabIndex={-1}>30</button></div>
        <div className="tc-tasks"><button type="button" className="rmc-chip" tabIndex={-1}><span>Reminder</span><small>9:00 AM</small></button>
          <button type="button" className="tc-more" tabIndex={-1}>9 more</button></div>
      </div>}
    </div></div>
    <div ref={popup} popover="manual" role="dialog" tabIndex={-1} className="tc-daypop rmc-daypop" aria-label={dayPop ? `Reminders · ${dayTitle(dayPop)}` : "Reminders"} data-list-lane="reminder-day" data-placement="{}" data-lane-label={dayPop ? dayTitle(dayPop) : "Reminders"} onToggle={e => {
            if ((e as unknown as ToggleEvent).newState === "closed") {
                tree.cancel();
                setDayPop(null);
                onClose();
                if (!keepFocus.current && opener.current?.isConnected)
                    opener.current.focus({ preventScroll: true });
                keepFocus.current = false;
            }
        }}>
      {dayPop && <>
        <div className="tc-daypop-head"><strong>{dayTitle(dayPop)}</strong><span>{dayPop === "none" ? undated.length : selected.length} {(dayPop === "none" ? undated.length : selected.length) === 1 ? "reminder" : "reminders"}</span>
          <button type="button" aria-label="Close" onClick={close}><WIcon d={CHROME.close}/></button></div>
        <div className="tc-daypop-list">
          {!real.length && !projected.length && <p className="rmc-none">{dayPop === "none" ? "Every reminder has a date." : "Nothing on this day."}</p>}
          {!!real.length && <ul className="rmc-rows">{[...real].sort(compareReminders).map(it => row(it, tree))}</ul>}
          {!!projected.length && <ul className="rmc-projected">{projected.map(o => <li key={o.key} className={o.kind === "skipped" ? "skipped" : historical(o) ? "done" : "future"}>
            <span className="rmc-ghost" aria-hidden="true">{historical(o) && <WIcon d={o.kind === "skipped" ? "M7 12h10" : CHROME.check}/>}</span>
            <span>{o.it.text}<small>{historical(o) ? `${o.kind === "skipped" ? "Skipped" : doneWord} ${clockOf(o.at)}` : `${timeLabel(o)} · ${repeatLabel(o.it)}`}</small></span>
            {o.it.amount && <small>{o.it.amount}</small>}
          </li>)}</ul>}
        </div>
        {canEdit && <button type="button" className="tc-daypop-add" onClick={() => addOn(dayPop)}><WIcon d={CHROME.plus}/>{dayPop === "none" ? "Add a reminder" : "Add a reminder on this day"}</button>}
      </>}
    </div>
  </div>;
}

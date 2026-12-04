"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { Item } from "../../../items.ts";
import type { ToolOptions } from "../../../tools.ts";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { DatePicker } from "../../../DatePicker.tsx";
import { TimePicker } from "../../../TimePicker.tsx";
import { boundPanelPopover, hasNestedOverlay } from "../../../panel-popover.ts";
import { focusOnOpen, keepKeyboard } from "../../../phone-viewport.ts";
import { useTodoPrefs } from "../../../todo-prefs.ts";
import BusyLabel from "../../../BusyLabel.tsx";
import { Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import { ToolHeaderSearch, type ToolMoreItem } from "../../ToolMoreMenu.tsx";
import { printPlan } from "../print.ts";
import type { PlannerPageLayout } from "../types.ts";
import type { CollectionHeader } from "../collection.tsx";
import { DayAgenda } from "./DayAgenda.tsx";
import { MonthGrid } from "./MonthGrid.tsx";
import { PlannerChip } from "./PlannerChip.tsx";
import { PlannerHeader } from "./PlannerHeader.tsx";
import { WeekColumns } from "./WeekColumns.tsx";
import { dayKeyOf, formatDayHeading, formatDueTime, formatPeriodTitle, fromYmd, groupByDay, isAnytime, isCurrentPeriod, moveDueAtToDay, startOfDay, stepAnchor, toDueAt, toYmd, type PlannerView } from "./dates.ts";
import "./core.css";
const VIEW_STORAGE_KEY = "itsha-plan-cal-view";
export type CalendarPlannerProps = {
    mobileHeader?: boolean;
    onHeader?: (header: CollectionHeader | null) => void;
    tabbed: boolean;
    renderPage: PlannerPageLayout;
    lines: Item[];
    opts: ToolOptions;
    title: string;
    today: string;
    width: number;
    canEdit: boolean;
    draft: string;
    setDraft: (text: string) => void;
    add: (text: string, extra: Record<string, unknown>) => Promise<boolean>;
    onUpdate: (it: Item, patch: Record<string, unknown>) => Promise<boolean>;
    onToggle: (it: Item) => Promise<void>;
    onEdit: (it: Item) => void;
    sendRef: MutableRefObject<(() => Promise<boolean>) | null>;
};
export function CalendarPlanner({ mobileHeader = false, onHeader, renderPage, lines, opts, title, today, width, canEdit, draft, add, onUpdate, onToggle, onEdit, sendRef, }: CalendarPlannerProps) {
    const { weekStart } = useTodoPrefs();
    const [view, setView] = useState<PlannerView>(() => {
        try {
            const saved = localStorage.getItem(VIEW_STORAGE_KEY);
            return saved === "week" || saved === "day" ? saved : "month";
        }
        catch {
            return "month";
        }
    });
    const [anchor, setAnchor] = useState<Date>(() => fromYmd(today) ?? startOfDay(new Date()));
    const [selectedDay, setSelectedDay] = useState(today);
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [quickAdd, setQuickAdd] = useState<{
        day: string;
        anchor: HTMLElement | null;
    } | null>(null);
    const [addTitle, setAddTitle] = useState("");
    const [addDay, setAddDay] = useState(today);
    const [addHm, setAddHm] = useState("");
    const [addErr, setAddErr] = useState("");
    const [adding, setAdding] = useState(false);
    const quickPopRef = useRef<HTMLDivElement>(null);
    const quickInputRef = useRef<HTMLInputElement>(null);
    const addLock = useRef(false);
    const switchView = (next: PlannerView) => {
        setView(next);
        try {
            localStorage.setItem(VIEW_STORAGE_KEY, next);
        }
        catch { }
    };
    const filtered = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();
        if (!needle)
            return lines;
        return lines.filter((it) => `${it.text} ${it.notes ?? ""} ${it.place ?? ""} ${it.who ?? ""}`.toLocaleLowerCase().includes(needle));
    }, [lines, query]);
    const byDay = useMemo(() => groupByDay(filtered), [filtered]);
    const unscheduled = useMemo(() => filtered.filter((it) => !it.dueAt).sort((a, b) => a.position - b.position), [filtered]);
    const isCurrent = isCurrentPeriod(anchor, view, today, weekStart);
    const periodTitle = formatPeriodTitle(anchor, view, weekStart, false);
    const shortTitle = formatPeriodTitle(anchor, view, weekStart, true);
    const jumpToday = () => {
        setAnchor(fromYmd(today) ?? startOfDay(new Date()));
        setSelectedDay(today);
    };
    const openQuickAdd = (day: string, anchorEl?: HTMLElement) => {
        if (!canEdit)
            return;
        setAddDay(day);
        setAddTitle("");
        setAddHm("");
        setAddErr("");
        setQuickAdd({ day, anchor: anchorEl ?? null });
    };
    const closeQuickAdd = () => {
        if (quickPopRef.current?.matches(":popover-open"))
            quickPopRef.current.hidePopover();
        setQuickAdd(null);
    };
    const placeQuickAdd = () => {
        const pop = quickPopRef.current;
        if (!pop || !pop.matches(":popover-open"))
            return;
        if (window.matchMedia("(max-width: 640px) and (pointer: coarse)").matches) {
            pop.style.left = "";
            pop.style.top = "";
            pop.style.maxWidth = "";
            return;
        }
        const vw = window.visualViewport?.width ?? window.innerWidth;
        const vh = window.visualViewport?.height ?? window.innerHeight;
        const box = pop.getBoundingClientRect();
        const anchorEl = quickAdd?.anchor;
        if (!anchorEl?.isConnected) {
            pop.style.left = `${Math.max(8, Math.round((vw - box.width) / 2))}px`;
            pop.style.top = `${Math.max(8, Math.round((vh - box.height) / 3))}px`;
            return;
        }
        const bounds = boundPanelPopover(pop, anchorEl);
        const r = anchorEl.getBoundingClientRect();
        pop.style.left = `${Math.max(bounds.left, Math.min(r.right - box.width, bounds.right - box.width))}px`;
        const below = r.bottom + 6;
        const above = r.top - box.height - 6;
        pop.style.top = `${below + box.height <= vh - 8 ? below : above >= 8 ? above : Math.max(8, vh - box.height - 8)}px`;
    };
    useLayoutEffect(() => {
        const pop = quickPopRef.current;
        if (!pop)
            return;
        if (quickAdd) {
            if (!pop.matches(":popover-open"))
                pop.showPopover();
            placeQuickAdd();
            focusOnOpen(quickInputRef.current);
        }
        else if (pop.matches(":popover-open")) {
            pop.hidePopover();
        }
    }, [quickAdd]);
    useEffect(() => {
        const pop = quickPopRef.current;
        if (!quickAdd || !pop)
            return;
        const outside = (target: EventTarget | null) => target instanceof Element && !pop.contains(target) && !target.closest(".dp-pop, dialog[open]");
        let pressed = false;
        const down = (e: PointerEvent) => { pressed = outside(e.target); };
        const up = (e: PointerEvent) => {
            const was = pressed;
            pressed = false;
            if (was && outside(e.target) && pop.matches(":popover-open"))
                closeQuickAdd();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || !pop.matches(":popover-open") || hasNestedOverlay(pop))
                return;
            e.preventDefault();
            closeQuickAdd();
        };
        document.addEventListener("pointerdown", down, true);
        document.addEventListener("pointerup", up, true);
        document.addEventListener("keydown", key);
        return () => {
            document.removeEventListener("pointerdown", down, true);
            document.removeEventListener("pointerup", up, true);
            document.removeEventListener("keydown", key);
        };
    }, [quickAdd]);
    const submitQuickAdd = async () => {
        if (addLock.current)
            return;
        const clean = addTitle.replace(/\s+/g, " ").trim();
        if (!clean) {
            setAddErr("Enter a plan title.");
            return;
        }
        addLock.current = true;
        setAdding(true);
        setAddErr("");
        try {
            const ok = await add(clean, { at: addDay ? toDueAt(addDay, addHm) : null });
            if (ok) {
                closeQuickAdd();
            }
            else {
                setAddErr("Couldn’t add this. Try again.");
            }
        }
        finally {
            addLock.current = false;
            setAdding(false);
        }
    };
    const doPrint = () => {
        const monthPrefix = toYmd(anchor).slice(0, 7);
        const inPeriod = view === "month"
            ? filtered.filter((it) => !it.dueAt || dayKeyOf(it.dueAt).startsWith(monthPrefix))
            : filtered;
        printPlan(title, periodTitle, inPeriod, opts.fields, (it) => (it.dueAt ? new Date(it.dueAt * 1000).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) : "No date"));
    };
    const latestPrint = useRef(doPrint);
    useLayoutEffect(() => { latestPrint.current = doPrint; });
    useEffect(() => {
        sendRef.current = async () => {
            const clean = draft.trim();
            if (!clean)
                return false;
            const targetDay = view === "day" ? toYmd(anchor) : selectedDay || today;
            return add(clean, { at: toDueAt(targetDay) });
        };
        return () => { sendRef.current = null; };
    }, [sendRef, draft, add, view, anchor, selectedDay, today]);
    useLayoutEffect(() => {
        if (!mobileHeader || !onHeader)
            return;
        const items: ToolMoreItem[] = [
            { label: "Search", icon: CHROME.search, onSelect: () => setSearchOpen(true) },
            {
                label: "View",
                submenu: (["month", "week", "day"] as const).map((v) => ({
                    label: v === "month" ? "Month" : v === "week" ? "Week" : "Day",
                    checked: view === v,
                    onSelect: () => switchView(v),
                })),
            },
            ...(!isCurrent ? [{ label: "Jump to today", onSelect: jumpToday }] : []),
            { label: "Print this plan", icon: SK.doc, onSelect: () => latestPrint.current() }
        ];
        onHeader({
            items,
            search: searchOpen || !!query ? (<ToolHeaderSearch autoFocus={searchOpen} label="Search this calendar" value={query} onChange={setQuery} count={filtered.length} onClose={() => { setSearchOpen(false); setQuery(""); }}/>) : undefined,
        });
    }, [mobileHeader, onHeader, view, isCurrent, searchOpen, query, filtered.length]);
    useEffect(() => () => onHeader?.(null), [onHeader]);
    const orderGroup = (it: Item) => (isAnytime(it.dueAt) ? "any" : String(it.dueAt ?? ""));
    const handleReorder = (it: Item, targetId: string, below: boolean) => {
        if (!canEdit)
            return;
        void onUpdate(it, below ? { after: targetId } : { before: targetId });
    };
    const handleMove = (it: Item, targetDay: string) => {
        if (!canEdit)
            return;
        void onUpdate(it, { at: moveDueAtToDay(it.dueAt, targetDay) });
    };
    const renderItemChip = (it: Item, roomy: boolean, dragOpts?: {
        dragging: boolean;
        onPointerDown?: (e: React.PointerEvent) => void;
        consumeClick: () => boolean;
    }) => {
        const time = formatDueTime(it.dueAt);
        return (<PlannerChip roomy={roomy} done={it.done} dragging={dragOpts?.dragging} title={it.text} time={time || undefined} tooltip={`${it.text}${time ? ` · ${time}` : ""}`} leading={<button type="button" className="pc-tick" data-pc-nodrag="" aria-pressed={it.done} aria-label={`${it.done ? "Mark not done" : "Complete"}: ${it.text}`} disabled={!canEdit} onClick={(e) => {
                    e.stopPropagation();
                    void onToggle(it);
                }}>
            {it.done && <WIcon d={CHROME.check}/>}
          </button>} onPointerDown={dragOpts?.onPointerDown} onClick={() => {
                if (dragOpts?.consumeClick())
                    return;
                if (canEdit)
                    onEdit(it);
            }}/>);
    };
    const compactHeader = mobileHeader || width < 520;
    const activeDayKey = view === "day" ? toYmd(anchor) : selectedDay || today;
    return renderPage(<div className="pc">
      <PlannerHeader title={periodTitle} shortTitle={shortTitle} isCurrent={isCurrent} onToday={jumpToday} onPrev={() => setAnchor((a) => stepAnchor(a, view, -1))} onNext={() => setAnchor((a) => stepAnchor(a, view, 1))} prevLabel={view === "day" ? "Previous day" : view === "week" ? "Previous week" : "Previous month"} nextLabel={view === "day" ? "Next day" : view === "week" ? "Next week" : "Next month"} view={view} views={["month", "week", "day"]} onViewChange={switchView} compact={compactHeader} right={<div className="pc-header-acts">
            <IconBtn icon={SK.doc} label="Print this plan" onClick={doPrint}/>
            {canEdit && (<Btn tone="primary" icon={SK.plus} onClick={(e) => openQuickAdd(activeDayKey, e.currentTarget)}>
                Add
              </Btn>)}
          </div>} mobileRight={canEdit ? (<button type="button" className="pc-mobile-add" aria-label="Add plan" title="Add plan" onClick={(e) => openQuickAdd(activeDayKey, e.currentTarget)}>
              <WIcon d={CHROME.plus}/>
            </button>) : undefined}/>

      <div className="pc-main">
        {view === "month" ? (<MonthGrid anchor={anchor} todayYmd={today} byDay={byDay} itemKey={(it) => it.id} itemLabel={(it) => it.text} itemDay={(it) => dayKeyOf(it.dueAt) || null} renderChip={(it, dragOpts) => renderItemChip(it, false, dragOpts)} renderAgendaItem={(it, dragOpts) => renderItemChip(it, true, dragOpts)} onReorder={handleReorder} orderGroup={orderGroup} renderCompactDot={(it) => <i className={`pc-dot${it.done ? " pc-dot-done" : ""}`}/>} canEdit={canEdit} onAddOn={(day, anchorEl) => openQuickAdd(day, anchorEl)} onMove={handleMove} selectedDay={selectedDay} onSelectDay={setSelectedDay} emptyHint="Press + on any day to add a plan" noun={["plan", "plans"]} addLabel="Add plan" totalCount={lines.length}/>) : view === "week" ? (<WeekColumns anchor={anchor} todayYmd={today} byDay={byDay} itemKey={(it) => it.id} itemLabel={(it) => it.text} itemDay={(it) => dayKeyOf(it.dueAt) || null} renderChip={(it, dragOpts) => renderItemChip(it, true, dragOpts)} canEdit={canEdit} onAddOn={(day, anchorEl) => openQuickAdd(day, anchorEl)} onMove={handleMove} emptyHint="Press + on any day to add a plan" addLabel="Add plan" totalCount={lines.length}/>) : (<DayAgenda day={toYmd(anchor)} todayYmd={today} items={byDay.get(toYmd(anchor)) ?? []} itemKey={(it) => it.id} itemDueAt={(it) => it.dueAt} renderItem={(it) => renderItemChip(it, true)} canEdit={canEdit} onAdd={(day, anchorEl) => openQuickAdd(day, anchorEl)} addLabel="Add plan" emptyHint="Nothing planned for this day." noun={["plan", "plans"]}/>)}

        {unscheduled.length > 0 && (<details className="pc-unscheduled">
            <summary>
              <span>No date</span>
              <span className="pc-unscheduled-count">{unscheduled.length}</span>
            </summary>
            <div className="pc-unscheduled-list">
              {unscheduled.map((it) => (<div key={it.id}>{renderItemChip(it, false)}</div>))}
            </div>
          </details>)}
      </div>

      
      <div ref={quickPopRef} popover="manual" role="dialog" className="pc-quickpop stu" aria-label="Add plan" onToggle={(e) => {
            if ((e as unknown as ToggleEvent).newState === "closed" && quickAdd)
                setQuickAdd(null);
        }}>
        {quickAdd && (<form className="pc-quickpop-form" noValidate onSubmit={(e) => {
                e.preventDefault();
                void submitQuickAdd();
            }}>
            <div className="pc-quickpop-head">
              <strong>{addDay ? formatDayHeading(addDay) : "Add plan"}</strong>
              <button type="button" className="pc-daypop-close" aria-label="Close" onClick={closeQuickAdd}>
                <WIcon d={CHROME.close}/>
              </button>
            </div>
            <input ref={quickInputRef} className="pc-quickpop-input" aria-label="Plan title" placeholder="What are you planning?" maxLength={200} value={addTitle} onChange={(e) => {
                setAddTitle(e.target.value);
                if (addErr)
                    setAddErr("");
            }}/>
            {addErr && <p className="pc-quickpop-err" role="alert">{addErr}</p>}
            <div className="pc-quickpop-pickers">
              <DatePicker value={addDay} onChange={setAddDay} label="Plan date" placeholder="No date"/>
              <TimePicker value={addHm} onChange={setAddHm} label="Plan time" placeholder="Anytime" clearable presets={["09:00", "12:00", "15:00", "18:00"]}/>
            </div>
            <div className="pc-quickpop-foot">
              <Btn onClick={closeQuickAdd} {...keepKeyboard}>Cancel</Btn>
              <Btn type="submit" tone="primary" aria-busy={adding || undefined} {...keepKeyboard}>
                <BusyLabel busy={adding} label="Add" busyLabel="Adding…"/>
              </Btn>
            </div>
          </form>)}
      </div>
    </div>, null, null);
}

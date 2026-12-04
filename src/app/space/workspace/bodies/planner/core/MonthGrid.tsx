"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { formatDate } from "../../../date-format.ts";
import { useTodoPrefs } from "../../../todo-prefs.ts";
import { DayPopover } from "./DayPopover.tsx";
import { useGridDrag } from "./drag.ts";
import { chipsShown, usePlannerMonthFit } from "./fit.ts";
import { formatDayHeading, monthGridDays, toYmd, weekdayLabels } from "./dates.ts";
export type MonthGridProps<T> = {
    anchor: Date;
    todayYmd: string;
    byDay: ReadonlyMap<string, readonly T[]>;
    itemKey: (item: T) => string;
    itemLabel: (item: T) => string;
    itemDay: (item: T) => string | null;
    renderChip: (item: T, opts: {
        dragging: boolean;
        onPointerDown?: (e: React.PointerEvent) => void;
        consumeClick: () => boolean;
    }) => ReactNode;
    renderAgendaItem: (item: T, opts?: {
        dragging: boolean;
        onPointerDown?: (e: React.PointerEvent) => void;
        consumeClick: () => boolean;
    }) => ReactNode;
    renderCompactDot?: (item: T) => ReactNode;
    canEdit: boolean;
    onAddOn?: (day: string, anchor?: HTMLElement) => void;
    onMove?: (item: T, targetDay: string) => void;
    onReorder?: (item: T, targetId: string, below: boolean) => void;
    orderGroup?: (item: T) => string;
    selectedDay?: string;
    onSelectDay?: (day: string) => void;
    emptyHint?: string;
    noun?: readonly [
        string,
        string
    ];
    addLabel?: string;
    totalCount?: number;
};
export function MonthGrid<T>({ anchor, todayYmd, byDay, itemKey, itemLabel, itemDay, renderChip, renderAgendaItem, renderCompactDot, canEdit, onAddOn, onMove, onReorder, orderGroup, selectedDay, onSelectDay, emptyHint, noun = ["item", "items"], addLabel = "Add", totalCount, }: MonthGridProps<T>) {
    const { weekStart } = useTodoPrefs();
    const calRef = useRef<HTMLDivElement>(null);
    const [calWidth, setCalWidth] = useState(0);
    const [coarse, setCoarse] = useState(false);
    const [popState, setPopState] = useState<{
        day: string;
        anchor: HTMLElement | null;
    } | null>(null);
    const [localSelected, setLocalSelected] = useState(todayYmd);
    const activeDay = selectedDay ?? localSelected;
    const pickDay = (day: string) => {
        setLocalSelected(day);
        onSelectDay?.(day);
    };
    useEffect(() => {
        const mq = window.matchMedia("(pointer: coarse)");
        const update = () => setCoarse(mq.matches);
        update();
        mq.addEventListener("change", update);
        return () => mq.removeEventListener("change", update);
    }, []);
    useEffect(() => {
        const el = calRef.current;
        if (!el)
            return;
        const ro = new ResizeObserver(([entry]) => {
            const w = entry.contentRect.width;
            if (w > 0)
                setCalWidth(w < 440 ? 1 : w < 540 ? 440 : w < 640 ? 540 : 640);
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const compact = calWidth > 0 && calWidth < (coarse ? 540 : 440);
    const cap = calWidth && calWidth < 540 ? 2 : 4;
    const days = useMemo(() => monthGridDays(anchor, weekStart), [anchor, weekStart]);
    const weekdays = useMemo(() => weekdayLabels(weekStart, compact ? "narrow" : "short"), [weekStart, compact]);
    const weeks = days.length / 7;
    const fit = usePlannerMonthFit(calRef, true, compact, weeks, cap);
    const drag = useGridDrag<T>({
        enabled: canEdit && !!onMove && !compact,
        onMove: (item, targetDay) => onMove?.(item, targetDay),
        getId: itemKey,
        getLabel: itemLabel,
        getDay: itemDay,
        onReorder: onReorder ? (item, targetId, below) => onReorder(item, targetId, below) : undefined,
        getGroup: orderGroup,
    });
    useEffect(() => {
        if (compact)
            return;
        const box = calRef.current?.querySelector<HTMLElement>(".pc-days");
        const cell = box?.querySelector<HTMLElement>(".pc-day.pc-today");
        if (!box || !cell)
            return;
        const b = box.getBoundingClientRect();
        const c = cell.getBoundingClientRect();
        if (c.top < b.top || c.bottom > b.bottom)
            box.scrollTop += c.top - b.top;
    }, [anchor, compact]);
    const monthPrefix = toYmd(anchor).slice(0, 7);
    const agendaDay = activeDay.startsWith(monthPrefix)
        ? activeDay
        : todayYmd.startsWith(monthPrefix) ? todayYmd : `${monthPrefix}-01`;
    const agendaItems = byDay.get(agendaDay) ?? [];
    const isEmpty = (totalCount ?? byDay.size) === 0;
    return (<div className={`pc-month-wrap${compact ? " pc-compact" : ""}`}>
      <div ref={calRef} className="pc-cal" role="grid" aria-label={formatDate(anchor, { month: "long", year: "numeric" })}>
        <div className="pc-weekdays" role="row">
          {weekdays.map((w, i) => <span key={i} role="columnheader">{w}</span>)}
        </div>
        <div className="pc-days">
          {days.map((d) => {
            const key = toYmd(d);
            const list = byDay.get(key) ?? [];
            const outside = d.getMonth() !== anchor.getMonth();
            const isToday = key === todayYmd;
            const isWeekend = d.getDay() === 0 || d.getDay() === 6;
            const isOver = drag.overDay === key;
            const isSelected = compact && key === agendaDay;
            const longLabel = formatDate(d, { weekday: "long", day: "numeric", month: "long" });
            const cls = `pc-day${isToday ? " pc-today" : ""}${outside ? " pc-out" : ""}${isWeekend ? " pc-wkend" : ""}${isOver ? " pc-over" : ""}${isSelected ? " pc-selected" : ""}`;
            if (compact) {
                return (<div key={key} role="gridcell" className={cls} data-pc-day={key} aria-selected={isSelected}>
                  <button type="button" className="pc-compact-cell" aria-label={`${longLabel}${list.length ? `, ${list.length} ${list.length === 1 ? noun[0] : noun[1]}` : ""}`} aria-pressed={isSelected} onClick={() => pickDay(key)}>
                    <span className="pc-num">{d.getDate()}</span>
                    <span className="pc-dots" aria-hidden="true">
                      {list.slice(0, 3).map((item) => (<span key={itemKey(item)} className="pc-dot-slot">
                          {renderCompactDot ? renderCompactDot(item) : <i className="pc-dot"/>}
                        </span>))}
                      {list.length > 3 && <em className="pc-dot-more">+{list.length - 3}</em>}
                    </span>
                  </button>
                </div>);
            }
            const shown = chipsShown(list.length, fit);
            const visible = list.slice(0, shown);
            const rest = list.length - shown;
            return (<div key={key} role="gridcell" className={cls} data-pc-day={key} aria-label={longLabel}>
                <div className="pc-daybar">
                  {list.length > 0 ? (<button type="button" className="pc-num pc-num-btn" data-pc-day-opener="" aria-haspopup="dialog" aria-label={`Open ${longLabel} (${list.length} ${list.length === 1 ? noun[0] : noun[1]})`} onClick={(e) => setPopState({ day: key, anchor: e.currentTarget })}>
                      {d.getDate() === 1 && outside
                        ? formatDate(d, { day: "numeric", month: "short" })
                        : d.getDate()}
                    </button>) : (<span className="pc-num">
                      {d.getDate() === 1 && outside
                        ? formatDate(d, { day: "numeric", month: "short" })
                        : d.getDate()}
                    </span>)}
                  {canEdit && onAddOn && (<button type="button" className="pc-add" aria-label={`${addLabel} on ${longLabel}`} title={`${addLabel} on ${formatDate(d, { day: "numeric", month: "short" })}`} onClick={(e) => onAddOn(key, e.currentTarget)}>
                      <WIcon d={CHROME.plus}/>
                    </button>)}
                </div>
                <div className="pc-chips">
                  {visible.map((item) => (<div key={itemKey(item)} className="pc-chip-wrap">
                      {renderChip(item, {
                        dragging: drag.draggingId === itemKey(item),
                        onPointerDown: canEdit && onMove ? (e) => drag.startDrag(e, item) : undefined,
                        consumeClick: drag.consumeClick,
                    })}
                    </div>))}
                  {rest > 0 && (<button type="button" className="pc-more" data-pc-day-opener="" aria-haspopup="dialog" aria-label={`Show all ${list.length} ${noun[1]} on ${longLabel}`} onClick={(e) => setPopState({ day: key, anchor: e.currentTarget })}>
                      +{rest} more
                    </button>)}
                </div>
              </div>);
        })}
        </div>

        
        {isEmpty && emptyHint && !compact && (<div className="pc-empty-banner" aria-live="polite">
            <span>{emptyHint}</span>
          </div>)}

        
        {!compact && (<div className="pc-day pc-fitprobe" aria-hidden="true">
            <div className="pc-daybar"><span className="pc-num">30</span></div>
            <div className="pc-chips">
              <div className="pc-chip"><span className="pc-chip-body"><span className="pc-chip-title">Sample</span></span></div>
              <button type="button" className="pc-more" tabIndex={-1}>+2 more</button>
            </div>
          </div>)}
      </div>

      
      {compact && (<section className="pc-compact-agenda" aria-label={formatDayHeading(agendaDay)}>
          <div className="pc-compact-agenda-head">
            <div className="pc-compact-agenda-title">
              <strong>{formatDayHeading(agendaDay)}</strong>
              <span>{agendaItems.length} {agendaItems.length === 1 ? noun[0] : noun[1]}</span>
            </div>
            {canEdit && onAddOn && (<button type="button" className="pc-compact-add" onClick={(e) => onAddOn(agendaDay, e.currentTarget)}>
                <WIcon d={CHROME.plus}/>
                <span>{addLabel}</span>
              </button>)}
          </div>
          <div className="pc-compact-agenda-list">
            {agendaItems.length > 0 ? (agendaItems.map((item) => <div key={itemKey(item)}>{renderAgendaItem(item)}</div>)) : (<p className="pc-compact-empty">{isEmpty && emptyHint ? emptyHint : `No ${noun[1]} on this day.`}</p>)}
          </div>
        </section>)}

      
      <DayPopover day={popState?.day ?? null} anchor={popState?.anchor ?? null} items={popState ? byDay.get(popState.day) ?? [] : []} itemKey={itemKey} renderItem={(item) => renderAgendaItem(item, {
            dragging: drag.draggingId === itemKey(item),
            onPointerDown: canEdit && onMove && !compact ? (e) => drag.startDrag(e, item) : undefined,
            consumeClick: drag.consumeClick,
        })} rowGroup={orderGroup} overRow={drag.overRow} canEdit={canEdit} addLabel={addLabel} onAdd={onAddOn ? (d) => onAddOn(d) : undefined} onClose={() => setPopState(null)} noun={noun}/>

      
      {drag.ghost && <DragGhost x={drag.ghost.x} y={drag.ghost.y} label={drag.ghost.label}/>}
    </div>);
}
function DragGhost({ x, y, label }: {
    x: number;
    y: number;
    label: string;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = ref.current;
        if (el && !el.matches(":popover-open"))
            el.showPopover();
    }, []);
    return (<div ref={ref} popover="manual" className="pc-ghost" aria-hidden="true" style={{ transform: `translate3d(${Math.round(x + 12)}px, ${Math.round(y - 14)}px, 0)` }}>
      {label}
    </div>);
}

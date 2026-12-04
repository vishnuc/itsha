"use client";
import { useMemo, type ReactNode } from "react";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { formatDate } from "../../../date-format.ts";
import { useTodoPrefs } from "../../../todo-prefs.ts";
import { useGridDrag } from "./drag.ts";
import { toYmd, weekGridDays } from "./dates.ts";
export type WeekColumnsProps<T> = {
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
    canEdit: boolean;
    onAddOn?: (day: string, anchor?: HTMLElement) => void;
    onMove?: (item: T, targetDay: string) => void;
    emptyHint?: string;
    addLabel?: string;
    totalCount?: number;
};
export function WeekColumns<T>({ anchor, todayYmd, byDay, itemKey, itemLabel, itemDay, renderChip, canEdit, onAddOn, onMove, emptyHint, addLabel = "Add", totalCount, }: WeekColumnsProps<T>) {
    const { weekStart } = useTodoPrefs();
    const days = useMemo(() => weekGridDays(anchor, weekStart), [anchor, weekStart]);
    const drag = useGridDrag<T>({
        enabled: canEdit && !!onMove,
        onMove: (item, targetDay) => onMove?.(item, targetDay),
        getId: itemKey,
        getLabel: itemLabel,
        getDay: itemDay,
    });
    const isEmpty = (totalCount ?? byDay.size) === 0;
    return (<div className="pc-week-wrap">
      <div className="pc-week" role="grid" aria-label="Week view">
        {days.map((d) => {
            const key = toYmd(d);
            const list = byDay.get(key) ?? [];
            const isToday = key === todayYmd;
            const isWeekend = d.getDay() === 0 || d.getDay() === 6;
            const isOver = drag.overDay === key;
            const longLabel = formatDate(d, { weekday: "long", day: "numeric", month: "long" });
            const wd = formatDate(d, { weekday: "short" });
            const cls = `pc-wcol${isToday ? " pc-today" : ""}${isWeekend ? " pc-wkend" : ""}${isOver ? " pc-over" : ""}`;
            return (<div key={key} role="gridcell" className={cls} data-pc-day={key} aria-label={longLabel}>
              <div className="pc-wcol-head">
                <div className="pc-wcol-date">
                  <span className="pc-wcol-wd">{wd}</span>
                  <span className="pc-num">{d.getDate()}</span>
                </div>
                {canEdit && onAddOn && (<button type="button" className="pc-add" aria-label={`${addLabel} on ${longLabel}`} title={`${addLabel} on ${formatDate(d, { day: "numeric", month: "short" })}`} onClick={(e) => onAddOn(key, e.currentTarget)}>
                    <WIcon d={CHROME.plus}/>
                  </button>)}
              </div>
              <div className="pc-wcol-list">
                {list.map((item) => (<div key={itemKey(item)} className="pc-chip-wrap">
                    {renderChip(item, {
                        dragging: drag.draggingId === itemKey(item),
                        onPointerDown: canEdit && onMove ? (e) => drag.startDrag(e, item) : undefined,
                        consumeClick: drag.consumeClick,
                    })}
                  </div>))}
              </div>
            </div>);
        })}
      </div>

      {isEmpty && emptyHint && (<div className="pc-empty-banner" aria-live="polite">
          <span>{emptyHint}</span>
        </div>)}

      {drag.ghost && (<div className="pc-ghost" aria-hidden="true" style={{ transform: `translate3d(${Math.round(drag.ghost.x + 12)}px, ${Math.round(drag.ghost.y - 14)}px, 0)` }}>
          {drag.ghost.label}
        </div>)}
    </div>);
}

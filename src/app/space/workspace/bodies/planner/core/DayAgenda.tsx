"use client";
import { useMemo, type ReactNode } from "react";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { formatDayHeading, formatDueTime, isAnytime } from "./dates.ts";
export type DayAgendaProps<T> = {
    day: string;
    todayYmd: string;
    items: readonly T[];
    itemKey: (item: T) => string;
    itemDueAt: (item: T) => number | null | undefined;
    renderItem: (item: T) => ReactNode;
    canEdit: boolean;
    onAdd?: (day: string, anchor?: HTMLElement) => void;
    addLabel?: string;
    emptyHint?: string;
    noun?: readonly [
        string,
        string
    ];
};
export function DayAgenda<T>({ day, todayYmd, items, itemKey, itemDueAt, renderItem, canEdit, onAdd, addLabel = "Add", emptyHint = "Nothing planned for this day.", noun = ["item", "items"], }: DayAgendaProps<T>) {
    const { anytime, timed } = useMemo(() => {
        const any: T[] = [];
        const clock: T[] = [];
        for (const item of items) {
            if (isAnytime(itemDueAt(item)))
                any.push(item);
            else
                clock.push(item);
        }
        clock.sort((a, b) => (itemDueAt(a) ?? 0) - (itemDueAt(b) ?? 0));
        return { anytime: any, timed: clock };
    }, [items, itemDueAt]);
    const isToday = day === todayYmd;
    return (<div className="pc-agenda-wrap">
      <div className="pc-agenda">
        <div className="pc-agenda-head">
          <div className="pc-agenda-meta">
            <h3 className={isToday ? "pc-today-text" : undefined}>{formatDayHeading(day)}</h3>
            {isToday && <span className="pc-badge">Today</span>}
            <span className="pc-agenda-count">
              {items.length} {items.length === 1 ? noun[0] : noun[1]}
            </span>
          </div>
          {canEdit && onAdd && (<button type="button" className="pc-compact-add" onClick={(e) => onAdd(day, e.currentTarget)}>
              <WIcon d={CHROME.plus}/>
              <span>{addLabel}</span>
            </button>)}
        </div>

        {items.length === 0 ? (<div className="pc-agenda-empty">
            <p>{emptyHint}</p>
          </div>) : (<div className="pc-agenda-body">
            {anytime.length > 0 && (<section className="pc-agenda-sec" aria-label="Anytime">
                <h4 className="pc-agenda-sec-label">Anytime</h4>
                <div className="pc-agenda-rows">
                  {anytime.map((item) => (<div key={itemKey(item)} className="pc-agenda-row pc-agenda-row-any">
                      {renderItem(item)}
                    </div>))}
                </div>
              </section>)}
            {timed.length > 0 && (<section className="pc-agenda-sec" aria-label="Scheduled">
                {anytime.length > 0 && <h4 className="pc-agenda-sec-label">Schedule</h4>}
                <div className="pc-agenda-rows">
                  {timed.map((item) => (<div key={itemKey(item)} className="pc-agenda-row">
                      <time className="pc-agenda-time">{formatDueTime(itemDueAt(item))}</time>
                      <div className="pc-agenda-slot">{renderItem(item)}</div>
                    </div>))}
                </div>
              </section>)}
          </div>)}
      </div>
    </div>);
}

"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { boundPanelPopover, hasNestedOverlay } from "../../../panel-popover.ts";
import { formatDayHeading } from "./dates.ts";
export type DayPopoverProps<T> = {
    day: string | null;
    anchor: HTMLElement | null;
    items: readonly T[];
    itemKey: (item: T) => string;
    renderItem: (item: T) => ReactNode;
    canEdit: boolean;
    addLabel?: string;
    onAdd?: (day: string) => void;
    onClose: () => void;
    noun?: readonly [
        string,
        string
    ];
    rowGroup?: (item: T) => string;
    overRow?: {
        id: string;
        below: boolean;
    } | null;
};
export function DayPopover<T>({ day, anchor, items, itemKey, renderItem, canEdit, addLabel = "Add", onAdd, onClose, noun = ["item", "items"], rowGroup, overRow, }: DayPopoverProps<T>) {
    const popRef = useRef<HTMLDivElement>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    const place = () => {
        const pop = popRef.current;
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
        if (!anchor?.isConnected) {
            pop.style.left = `${Math.max(8, Math.min(box.left, vw - box.width - 8))}px`;
            pop.style.top = `${Math.max(8, Math.min(box.top, vh - box.height - 8))}px`;
            return;
        }
        const bounds = boundPanelPopover(pop, anchor);
        const r = anchor.getBoundingClientRect();
        pop.style.left = `${Math.max(bounds.left, Math.min(r.left, bounds.right - box.width))}px`;
        const below = r.bottom + 6;
        const above = r.top - box.height - 6;
        pop.style.top = `${below + box.height <= vh - 8 ? below : above >= 8 ? above : Math.max(8, vh - box.height - 8)}px`;
    };
    useLayoutEffect(() => {
        const pop = popRef.current;
        if (!pop)
            return;
        if (day) {
            if (!pop.matches(":popover-open"))
                pop.showPopover();
            place();
        }
        else if (pop.matches(":popover-open")) {
            pop.hidePopover();
        }
    }, [day, anchor]);
    useEffect(() => {
        const pop = popRef.current;
        if (!day || !pop)
            return;
        const ro = new ResizeObserver(() => place());
        ro.observe(pop);
        const outside = (target: EventTarget | null) => target instanceof Element && !pop.contains(target) && !target.closest("[data-pc-day-opener], dialog[open]");
        let pressed = false;
        const down = (e: PointerEvent) => { pressed = outside(e.target); };
        const up = (e: PointerEvent) => {
            const was = pressed;
            pressed = false;
            if (was && outside(e.target) && pop.matches(":popover-open")) {
                pop.hidePopover();
                onCloseRef.current();
            }
        };
        const key = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || !pop.matches(":popover-open") || hasNestedOverlay(pop))
                return;
            e.preventDefault();
            pop.hidePopover();
            onCloseRef.current();
        };
        document.addEventListener("pointerdown", down, true);
        document.addEventListener("pointerup", up, true);
        document.addEventListener("keydown", key);
        return () => {
            ro.disconnect();
            document.removeEventListener("pointerdown", down, true);
            document.removeEventListener("pointerup", up, true);
            document.removeEventListener("keydown", key);
        };
    }, [day]);
    const countText = `${items.length} ${items.length === 1 ? noun[0] : noun[1]}`;
    return (<div ref={popRef} popover="manual" role="dialog" className="pc-daypop" aria-label={day ? formatDayHeading(day) : "Day details"} onToggle={(e) => {
            if ((e as unknown as ToggleEvent).newState === "closed" && day)
                onClose();
        }}>
      {day && (<>
          <div className="pc-daypop-head">
            <div>
              <strong>{formatDayHeading(day)}</strong>
              <span>{countText}</span>
            </div>
            <button type="button" className="pc-daypop-close" aria-label="Close" onClick={() => {
                popRef.current?.hidePopover();
                onClose();
            }}>
              <WIcon d={CHROME.close}/>
            </button>
          </div>
          <div className="pc-daypop-list">
            {items.length ? (items.map((item) => {
                const key = itemKey(item);
                const line = overRow?.id === key ? (overRow.below ? " pc-drop-below" : " pc-drop-above") : "";
                return (<div key={key} className={`pc-daypop-row${line}`} data-pc-row={key} data-pc-row-day={day} data-pc-row-group={rowGroup?.(item) ?? ""}>
                    {renderItem(item)}
                  </div>);
            })) : (<p className="pc-daypop-empty">Nothing planned for this day.</p>)}
          </div>
          {canEdit && onAdd && (<button type="button" className="pc-daypop-add" onClick={() => {
                    const targetDay = day;
                    popRef.current?.hidePopover();
                    onClose();
                    onAdd(targetDay);
                }}>
              <WIcon d={CHROME.plus}/>
              <span>{addLabel}</span>
            </button>)}
        </>)}
    </div>);
}

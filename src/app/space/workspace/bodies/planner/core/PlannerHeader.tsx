"use client";
import type { ReactNode } from "react";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import type { PlannerView } from "./dates.ts";
const VIEW_LABELS: Record<PlannerView, string> = {
    month: "Month",
    week: "Week",
    day: "Day",
};
export type PlannerHeaderProps = {
    title: string;
    shortTitle?: string;
    isCurrent: boolean;
    onToday: () => void;
    onPrev: () => void;
    onNext: () => void;
    prevLabel: string;
    nextLabel: string;
    view?: PlannerView;
    views?: readonly PlannerView[];
    onViewChange?: (view: PlannerView) => void;
    right?: ReactNode;
    mobileRight?: ReactNode;
    compact?: boolean;
};
export function PlannerHeader({ title, shortTitle, isCurrent, onToday, onPrev, onNext, prevLabel, nextLabel, view, views, onViewChange, right, mobileRight, compact = false, }: PlannerHeaderProps) {
    if (compact) {
        return (<header className="pc-bar pc-bar-compact">
        <div className="pc-nav">
          <button type="button" className="pc-nav-btn" aria-label={prevLabel} onClick={onPrev}>
            <WIcon d={CHROME.back}/>
          </button>
          <button type="button" className={`pc-title-btn${!isCurrent ? " pc-off-today" : ""}`} aria-label={isCurrent ? title : `${title} — jump to today`} title={isCurrent ? title : "Jump to today"} onClick={() => {
                if (!isCurrent)
                    onToday();
            }}>
            <span className="pc-title-text" aria-live="polite">{shortTitle ?? title}</span>
            {!isCurrent && <span className="pc-today-dot" aria-hidden="true"/>}
          </button>
          <button type="button" className="pc-nav-btn" aria-label={nextLabel} onClick={onNext}>
            <WIcon d={CHROME.forward}/>
          </button>
        </div>
        {mobileRight && <div className="pc-bar-right">{mobileRight}</div>}
      </header>);
    }
    return (<header className="pc-bar">
      <div className="pc-bar-left">
        <button type="button" className={`pc-today-btn${isCurrent ? " pc-today-now" : ""}`} onClick={onToday}>
          Today
        </button>
        <div className="pc-nav" role="group" aria-label="Navigate period">
          <button type="button" className="pc-nav-btn" aria-label={prevLabel} onClick={onPrev}>
            <WIcon d={CHROME.back}/>
          </button>
          <button type="button" className="pc-nav-btn" aria-label={nextLabel} onClick={onNext}>
            <WIcon d={CHROME.forward}/>
          </button>
        </div>
        <h2 className="pc-title" aria-live="polite">{title}</h2>
      </div>
      <div className="pc-bar-right">
        {views && views.length > 1 && view && onViewChange && (<div className="pc-seg" role="radiogroup" aria-label="Calendar view">
            {views.map((v) => (<button key={v} type="button" role="radio" aria-checked={view === v} className={view === v ? "on" : undefined} onClick={() => onViewChange(v)}>
                {VIEW_LABELS[v]}
              </button>))}
          </div>)}
        {right}
      </div>
    </header>);
}

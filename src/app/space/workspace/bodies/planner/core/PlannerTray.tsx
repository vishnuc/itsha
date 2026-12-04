"use client";
import { useState, type ReactNode } from "react";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
export type PlannerTrayProps = {
    title: string;
    count: number;
    emptyHint?: string;
    className?: string;
    laneProps?: Record<string, string | boolean | undefined>;
    defaultOpen?: boolean;
    children: ReactNode;
    adder?: ReactNode;
};
export function PlannerTray({ title, count, emptyHint = "No day yet", className, laneProps, defaultOpen = false, children, adder, }: PlannerTrayProps) {
    const [open, setOpen] = useState(defaultOpen);
    return (<section className={`pc-tray${open ? " pc-tray-open" : ""}${className ? ` ${className}` : ""}`} aria-label={title} {...laneProps}>
      <button type="button" className="pc-tray-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="pc-tray-chev" aria-hidden="true">
          <WIcon d={CHROME.forward}/>
        </span>
        <span className="pc-tray-title">{title}</span>
        {count > 0 ? (<span className="pc-tray-count">{count}</span>) : (<span className="pc-tray-hint">{emptyHint}</span>)}
      </button>
      {open && (<div className="pc-tray-body">
          {count > 0 && <div className="pc-tray-list">{children}</div>}
          {adder && <div className="pc-tray-add">{adder}</div>}
        </div>)}
    </section>);
}

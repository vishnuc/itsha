"use client";
import type { MouseEvent, PointerEvent, ReactNode } from "react";
export type PlannerChipProps = {
    leading?: ReactNode;
    title: string;
    time?: string;
    trailing?: ReactNode;
    dotColor?: string;
    done?: boolean;
    muted?: boolean;
    roomy?: boolean;
    dragging?: boolean;
    tooltip?: string;
    className?: string;
    onClick?: (e: MouseEvent<HTMLDivElement>) => void;
    onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
};
export function PlannerChip({ leading, title, time, trailing, dotColor, done = false, muted = false, roomy = false, dragging = false, tooltip, className, onClick, onPointerDown, }: PlannerChipProps) {
    return (<div role={onClick ? "button" : undefined} tabIndex={onClick ? 0 : undefined} title={tooltip ?? title} className={`pc-chip${roomy ? " pc-chip-roomy" : ""}${done ? " pc-done" : ""}${muted ? " pc-muted" : ""}${dragging ? " pc-dragging" : ""}${className ? ` ${className}` : ""}`} onClick={onClick} onPointerDown={onPointerDown} onKeyDown={onClick ? (e) => {
            if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                e.preventDefault();
                onClick(e as unknown as MouseEvent<HTMLDivElement>);
            }
        } : undefined}>
      {dotColor && <span className="pc-chip-dot" style={{ background: dotColor }} aria-hidden="true"/>}
      {leading && <span className="pc-chip-lead">{leading}</span>}
      <span className="pc-chip-body">
        <span className="pc-chip-title">{title}</span>
        {time && <time className="pc-chip-time">{time}</time>}
      </span>
      {trailing && <span className="pc-chip-trail">{trailing}</span>}
    </div>);
}

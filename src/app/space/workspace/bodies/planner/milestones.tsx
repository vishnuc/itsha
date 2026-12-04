"use client";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Item } from "../../items.ts";
import type { LineOptions, PlannerPageLayout } from "./types.ts";
import { dayMonth } from "./shared.ts";
import { ToolComposer, ToolComposerOptions } from "../ToolComposer.tsx";
import { Btn } from "../studio/Studio.tsx";
import { DatePicker } from "../../DatePicker.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import BusyLabel from "../../BusyLabel.tsx";
import { useFieldErrors } from "../../field-errors.tsx";
const DAY = 86400000;
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const daysFrom = (at: number, today: Date) => Math.round((startOfDay(new Date(at * 1000)).getTime() - startOfDay(today).getTime()) / DAY);
type Props = {
    tabbed: boolean;
    renderPage: PlannerPageLayout;
    lines: Item[];
    width: number;
    canEdit: boolean;
    today: Date;
    renderLine: (it: Item, o?: LineOptions) => ReactNode;
    add: (text: string, date?: string) => Promise<boolean>;
    draft: string;
    setDraft: (s: string) => void;
};
export function Milestones({ tabbed, renderPage, lines, width, canEdit, today, renderLine, add, draft, setDraft }: Props) {
    const [due, setDue] = useState(""), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
    const lock = useRef(false), latest = useRef(draft);
    latest.current = draft;
    const check = useFieldErrors({ text: !draft.trim() && "Enter a milestone." });
    const dated = lines.filter((it) => it.dueAt).sort((a, b) => a.dueAt! - b.dueAt!);
    const late = dated.filter(it => !it.done && daysFrom(it.dueAt!, today) < 0);
    const soon = dated.filter((it) => !it.done && daysFrom(it.dueAt!, today) >= 0 && daysFrom(it.dueAt!, today) <= 31);
    const later = dated.filter((it) => !it.done && daysFrom(it.dueAt!, today) > 31);
    const past = dated.filter((it) => it.done).reverse();
    const undated = lines.filter((it) => !it.dueAt);
    const wide = width >= 820 && dated.length > 0;
    const bar = (it: Item) => {
        const n = daysFrom(it.dueAt!, today);
        const state = it.done ? "reached" : n < 0 ? "late" : n === 0 ? "today" : n <= 7 ? "near" : "far";
        const count = it.done ? { big: n < 0 ? String(-n) : n === 0 ? "0" : String(n), unit: n < 0 ? (n === -1 ? "day ago" : "days ago") : n === 0 ? "reached today" : "reached early" }
            : n === 0 ? { big: "Today", unit: "" } : n < 0 ? { big: String(-n), unit: n === -1 ? "day late" : "days late" } : { big: String(n), unit: n === 1 ? "day left" : "days left" };
        return renderLine(it, { className: `pms-bar ${state}`, tick: "start", sub: new Date(it.dueAt! * 1000).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", year: new Date(it.dueAt! * 1000).getFullYear() === today.getFullYear() ? undefined : "numeric" }),
            aside: <span className="pms-cap" aria-label={count.unit ? `${count.big} ${count.unit}` : count.big}><b>{count.big}</b>{count.unit && <small>{count.unit}</small>}</span> });
    };
    const group = (title: string, items: Item[], empty?: string) => (items.length || empty) ? <section className="pms-group">
    <h4>{title}{items.length > 0 && <span>{items.length}</span>}</h4>
    {items.length ? items.map(bar) : <p className="pms-empty">{empty}</p>}
  </section> : null;
    const composer = canEdit && <ToolComposer dock="inline" className="pms-add" noValidate onComposingChange={setOpen} onSubmit={async (e) => {
            e.preventDefault();
            if (lock.current || check.stop())
                return;
            const submitted = draft;
            lock.current = true;
            setBusy(true);
            try {
                if (await add(submitted, due)) {
                    if (latest.current === submitted)
                        setDraft("");
                    setDue("");
                }
            }
            finally {
                lock.current = false;
                setBusy(false);
            }
        }}><div className="pq-entry"><input value={draft} onChange={e => setDraft(e.target.value)} maxLength={200} aria-label="New milestone" placeholder="e.g. Book venue 3 Oct" {...check.field("text")}/><Btn type="submit" tone="primary" aria-busy={busy || undefined} {...keepKeyboard}><BusyLabel busy={busy} label="Add" busyLabel="Adding…"/></Btn></div>
      {check.message("text")}<ToolComposerOptions open={open}><DatePicker value={due} onChange={setDue} label="Milestone date" placeholder="Choose a date" className="pn-timepick"/></ToolComposerOptions>
    </ToolComposer>;
    const list = <div className="pms-list">
    {!tabbed && composer}
    {!lines.length && <div className="pms-ghost" aria-hidden="true"><span>Add a date to count down to</span><b>–</b></div>}
    {group("Overdue", late)}
    {group("Coming up", soon)}
    {group("Later", later)}
    {undated.length > 0 && <section className="pms-group"><h4>No date yet<span>{undated.length}</span></h4>{undated.map((it) => renderLine(it, { className: "pms-bar undated", tick: "start" }))}</section>}
    {group("Reached", past)}
  </div>;
    if (!wide)
        return renderPage(<div className="pms">{list}</div>, tabbed ? composer : null);
    const from = new Date(Math.min(today.getTime(), dated[0].dueAt! * 1000));
    from.setDate(1);
    from.setHours(0, 0, 0, 0);
    const lastAt = new Date(Math.max(today.getTime(), dated[dated.length - 1].dueAt! * 1000));
    const to = new Date(lastAt.getFullYear(), lastAt.getMonth() + 1, 1);
    const span = to.getTime() - from.getTime();
    const x = (t: number) => `${((t - from.getTime()) / span) * 100}%`;
    const months: Date[] = [];
    for (let m = new Date(from); m < to && months.length < 120; m = new Date(m.getFullYear(), m.getMonth() + 1, 1))
        months.push(m);
    const trackPx = Math.max(200, (width - 48) * 0.6 - 34), perMonth = trackPx / Math.max(1, months.length);
    const step = Math.max(1, Math.ceil(34 / perMonth));
    const monthLabel = (m: Date, i: number) => i % step !== 0 ? "" : m.getMonth() === 0 ? perMonth * step >= 60 ? m.toLocaleDateString([], { month: "short", year: "numeric" }) : String(m.getFullYear()) : m.toLocaleDateString([], { month: "short" });
    const lanes: number[] = [];
    const rowOf = dated.map((it) => {
        const at = ((it.dueAt! * 1000 - from.getTime()) / span) * trackPx, end = (it.dueAt! * 1000 - from.getTime()) / span > 0.55;
        const w = Math.min(170, 16 + it.text.length * 6.2), a = end ? at - w : at, b = end ? at : at + w;
        let row = [0, 1, 2, 3].find((r) => lanes[r] === undefined || lanes[r] + 8 <= a);
        if (row === undefined)
            row = [0, 1, 2, 3].reduce((x, y) => lanes[y] < lanes[x] ? y : x, 0);
        lanes[row] = Math.max(lanes[row] ?? -Infinity, b);
        return row;
    });
    return renderPage(<div className="pms wide">
    {list}
    <section className="pms-axis" aria-label="On a timeline">
      <div className="pms-track">
        {months.map((m) => <span key={m.getTime()} className="pms-month" style={{ left: x(m.getTime()) } as CSSProperties}>
          {monthLabel(m, months.indexOf(m))}</span>)}
        <i className="pms-today" style={{ left: x(today.getTime()) } as CSSProperties}><small>Today</small></i>
        {dated.map((it, i) => {
            const n = daysFrom(it.dueAt!, today), state = it.done ? "reached" : n < 0 ? "late" : n === 0 ? "today" : n <= 7 ? "near" : "far";
            return <span key={it.id} className={`pms-dia ${state}${(it.dueAt! * 1000 - from.getTime()) / span > 0.55 ? " end" : ""}`} style={{ left: x(it.dueAt! * 1000), top: `${22 + rowOf[i] * 26}px` } as CSSProperties} title={`${it.text} · ${dayMonth(new Date(it.dueAt! * 1000))}`}><i /><small>{it.text}</small></span>;
        })}
      </div>
    </section>
  </div>, tabbed ? composer : null);
}

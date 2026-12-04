"use client";
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { parseWhen } from "./items.ts";
import { WIcon } from "./WIcon.tsx";
import { formatDate } from "./date-format.ts";
import { useTodoPrefs, weekOffset } from "./todo-prefs.ts";
import { boundPanelPopover } from "./panel-popover.ts";
export type DatePickerProps = {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    label?: string;
    className?: string;
    clearable?: boolean;
    counts?: ReadonlyMap<string, number>;
    past?: boolean;
    ahead?: boolean;
    refocus?: RefObject<HTMLInputElement | null>;
};
const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, "0");
export const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromYmd = (v: string): Date | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m)
        return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
};
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const PAST_KEY = "itsha-datepicker-past";
const PAST_MONTHS = 12;
const dayButton = (target: EventTarget | null) => (target as Element | null)?.closest?.<HTMLButtonElement>("button[data-day]") ?? null;
const until = (d: Date, weekday: number) => (weekday - d.getDay() + 7) % 7;
const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
function pastDay(text: string, today: Date): Date | null {
    const t = text.trim().toLowerCase();
    if (t === "today")
        return today;
    if (t === "yesterday" || t === "yday")
        return addDays(today, -1);
    if (t === "last week")
        return addDays(today, -7);
    const ago = /^(\d{1,3}) (day|days|week|weeks) ago$/.exec(t);
    if (ago)
        return addDays(today, -Number(ago[1]) * (ago[2].startsWith("week") ? 7 : 1));
    const name = t.replace(/^(last|on) /, "");
    const weekday = WEEKDAY_NAMES.findIndex(w => w === name || w.slice(0, 3) === name);
    if (weekday < 0)
        return pastDate(t, today);
    return addDays(today, -((today.getDay() - weekday + 7) % 7 || (t.startsWith("last ") ? 7 : 0)));
}
function pastDate(t: string, today: Date): Date | null {
    if (!/\d/.test(t) || !(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(t) || /\d\s*[\/.-]\s*\d/.test(t)))
        return null;
    const hit = parseWhen(`x ${t}`, today, false) ?? (/^\d{1,2}\s*[\/.-]\s*\d{1,2}$/.test(t) ? parseWhen(`x on ${t}`, today, false) : null);
    if (!hit)
        return null;
    let day = startOfDay(new Date(hit.at * 1000));
    if (day.getTime() > today.getTime() && !/\b\d{4}\b/.test(t))
        day = new Date(day.getFullYear() - 1, day.getMonth(), day.getDate());
    return day.getTime() <= today.getTime() ? day : null;
}
export function dayLabel(value: string, now = new Date()): string {
    const d = fromYmd(value);
    if (!d)
        return "";
    const today = startOfDay(now), diff = Math.round((d.getTime() - today.getTime()) / DAY);
    if (diff === 0)
        return "Today";
    if (diff === 1)
        return "Tomorrow";
    if (diff === -1)
        return "Yesterday";
    if (diff > 1 && diff < 7)
        return formatDate(d, { weekday: "long" });
    return formatDate(d, { day: "numeric", month: "short", ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}) });
}
const QUICK_ICONS = {
    chip: "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 9.5h16M8 3v4M16 3v4",
    today: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
    tomorrow: "M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 5v3M4.9 9.4l2 1.6M19.1 9.4l-2 1.6",
    week: "M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4M4 12h11M11 8l4 4-4 4",
    weekend: "M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9ZM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c0 1.5 1 1.5 1 3M11.5 3.5c0 1.5 1 1.5 1 3",
    next: "M5 7l5 5-5 5M12 7l5 5-5 5",
    none: "M8 20h11M5.5 15.5 14 7l4 4-8.5 8.5H6.5l-1-1v-3ZM10.5 10.5l4 4",
    yesterday: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
    before: "M19 7l-5 5 5 5M12 7l-5 5 5 5",
};
export function DatePicker({ value, onChange, placeholder = "Date", label = "Date", className, clearable = true, counts, past = false, ahead = false, refocus }: DatePickerProps) {
    const id = useId(), trigger = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false), [typed, setTyped] = useState("");
    const [built, setBuilt] = useState(false), [full, setFull] = useState(false);
    const selected = fromYmd(value);
    const now = new Date(), today = startOfDay(now);
    const { weekStart } = useTodoPrefs();
    const quick = useMemo(() => {
        const t = startOfDay(new Date());
        if (past)
            return [
                { key: "today", label: "Today", date: t },
                { key: "yesterday", label: "Yesterday", date: addDays(t, -1) },
                { key: "before", label: "2 days ago", date: addDays(t, -2) }
            ] as const;
        const friday = until(t, 5), saturday = until(t, 6) || 7, monday = until(t, weekStart) || 7;
        const rows = [
            { key: "today", label: "Today", date: t },
            { key: "tomorrow", label: "Tomorrow", date: addDays(t, 1) },
            ...(friday >= 2 && friday < monday ? [{ key: "week", label: "Later this week", date: addDays(t, friday) }] : []),
            ...(saturday < monday ? [{ key: "weekend", label: "This weekend", date: addDays(t, saturday) }] : []),
            { key: "next", label: "Next week", date: addDays(t, monday) }
        ] as const;
        return rows;
    }, [weekStart, past]);
    const parsed = useMemo(() => {
        const text = typed.trim();
        if (!text)
            return null;
        if (past) {
            const day = pastDay(text, startOfDay(new Date()));
            return day ? toYmd(day) : null;
        }
        const hit = parseWhen(`x ${text}`, new Date(), false);
        if (!hit)
            return null;
        const day = startOfDay(new Date(hit.at * 1000)), start = startOfDay(new Date());
        if (ahead && day < start && !/\b\d{4}\b/.test(text) && !/\b(?:yesterday|yday|ago|last)\b/i.test(text)) {
            const next = new Date(day.getFullYear() + 1, day.getMonth(), day.getDate());
            return next.getMonth() === day.getMonth() ? toYmd(next) : toYmd(day);
        }
        return toYmd(day);
    }, [typed, past, ahead]);
    const place = () => {
        const popup = pop.current, button = trigger.current;
        if (!popup || !button)
            return;
        const bounds = boundPanelPopover(popup, button);
        const r = button.getBoundingClientRect(), box = popup.getBoundingClientRect();
        const viewport = window.visualViewport, top = viewport?.offsetTop ?? 0, bottom = top + (viewport?.height ?? window.innerHeight);
        popup.style.left = `${Math.max(bounds.left, Math.min(r.left, bounds.right - box.width))}px`;
        const below = r.bottom + 6, above = r.top - box.height - 6;
        popup.style.top = `${below + box.height <= bottom - 8 ? below : Math.max(top + 8, above)}px`;
    };
    useLayoutEffect(() => {
        if (open) {
            place();
            field.current?.focus({ preventScroll: true });
        }
    }, [open]);
    useEffect(() => {
        if (!open)
            return;
        const reposition = () => place();
        window.addEventListener("resize", reposition);
        window.addEventListener("scroll", reposition, true);
        return () => { window.removeEventListener("resize", reposition); window.removeEventListener("scroll", reposition, true); };
    }, [open]);
    const show = () => {
        flushSync(() => { setBuilt(true); setFull(false); setTyped(""); setHover(null); });
        pop.current?.showPopover();
        place();
        requestAnimationFrame(() => setTimeout(() => setFull(true), 0));
    };
    const returnFocus = () => { const field = refocus?.current; (field?.isConnected ? field : trigger.current)?.focus({ preventScroll: true }); };
    const choose = (v: string) => { onChange(v); pop.current?.hidePopover(); returnFocus(); };
    const [showPast, setShowPast] = useState(() => {
        try {
            return localStorage.getItem(PAST_KEY) === "1";
        }
        catch {
            return false;
        }
    });
    const allowPast = past || showPast || (!!selected && selected.getTime() < today.getTime());
    const togglePast = () => {
        const next = !showPast;
        setShowPast(next);
        try {
            if (next)
                localStorage.setItem(PAST_KEY, "1");
            else
                localStorage.removeItem(PAST_KEY);
        }
        catch { }
    };
    const todayYmd = toYmd(today);
    const months = useMemo(() => {
        const t = startOfDay(new Date()), out: {
            first: Date;
            cells: (Date | null)[];
        }[] = [];
        if (!built)
            return out;
        for (let k = allowPast ? -PAST_MONTHS : 0; k < (past ? 1 : 13); k++) {
            const first = new Date(t.getFullYear(), t.getMonth() + k, 1), last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
            const from = k === 0 && !allowPast ? addDays(t, -weekOffset(t, weekStart)) : first;
            const cells: (Date | null)[] = Array(weekOffset(from, weekStart)).fill(null);
            for (let d = from; d <= last; d = addDays(d, 1))
                cells.push(d);
            out.push({ first, cells });
        }
        return out;
    }, [weekStart, allowPast, built, past]);
    const thisMonth = allowPast ? PAST_MONTHS : 0;
    const anchorMonth = Math.max(0, months.findIndex(m => { const d = selected ?? today; return m.first.getFullYear() === d.getFullYear() && m.first.getMonth() === d.getMonth(); }));
    const firstShown = past ? Math.max(0, anchorMonth - 2) : anchorMonth;
    const [shownIndex, setShownIndex] = useState(0), [hover, setHover] = useState<string | null>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const monthName = formatDate(months[shownIndex]?.first ?? today, { month: "short", year: "numeric" });
    const weekdays = Array.from({ length: 7 }, (_, i) => formatDate(addDays(new Date(2024, 0, 7 + weekStart), i), { weekday: "narrow" }));
    const syncHeader = () => {
        const box = scroller.current;
        if (!box)
            return;
        const top = box.scrollTop + 8;
        let index = 0;
        for (const section of box.querySelectorAll<HTMLElement>("[data-month]"))
            if (section.offsetTop <= top)
                index = Number(section.dataset.month);
        setShownIndex(index);
    };
    const jumpTo = (index: number) => {
        const box = scroller.current, section = box?.querySelector<HTMLElement>(`[data-month="${Math.max(0, Math.min(months.length - 1, index))}"]`);
        if (box && section)
            box.scrollTo({ top: section.offsetTop, behavior: "smooth" });
    };
    useLayoutEffect(() => {
        if (!open)
            return;
        const box = scroller.current, day = box?.querySelector<HTMLElement>(`[data-day="${value || toYmd(new Date())}"]`);
        if (box && day)
            box.scrollTop = Math.max(0, (day.closest("section") as HTMLElement).offsetTop);
        syncHeader();
    }, [open, allowPast, full]);
    const gridKey = (e: KeyboardEvent<HTMLDivElement>) => {
        const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        if (!(e.key in moves))
            return;
        e.preventDefault();
        const at = fromYmd((document.activeElement as HTMLElement)?.dataset.day ?? "") ?? selected ?? today;
        const next = addDays(at, moves[e.key]);
        const el = pop.current?.querySelector<HTMLButtonElement>(`[data-day="${toYmd(next)}"]`);
        el?.focus();
        el?.scrollIntoView({ block: "nearest" });
    };
    const text = value ? dayLabel(value) : placeholder;
    const overdue = !past && selected ? selected.getTime() < today.getTime() : false;
    const diff = selected && !past ? Math.round((selected.getTime() - today.getTime()) / DAY) : null;
    const tone = diff === null ? "" : diff < 0 ? "" : diff === 0 ? " tone-today" : diff === 1 ? " tone-tomorrow" : diff < 7 ? " tone-soon" : "";
    return <>
    <button ref={trigger} type="button" className={`dp-chip${value ? " set" : ""}${overdue ? " late" : ""}${tone}${className ? ` ${className}` : ""}`} aria-label={value ? `${label}: ${text}` : label} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={show}>
      <WIcon d={QUICK_ICONS.chip}/><span>{text}</span>
    </button>
    <div ref={pop} id={id} popover="auto" role="dialog" aria-label={`Choose ${label.toLowerCase()}`} className="dp-pop" onToggle={e => {
            const shown = (e as unknown as ToggleEvent).newState === "open";
            setOpen(shown);
            if (!shown)
                setBuilt(false);
        }} onKeyDown={e => {
            e.stopPropagation();
            if (e.key === "Escape") {
                e.preventDefault();
                pop.current?.hidePopover();
                returnFocus();
            }
        }}>
      {built && <>
      
      <div className="dp-type">
        <WIcon d="M4 7V5h16v2M9 19h6M12 5v14"/>
        <input ref={field} value={typed} onChange={e => setTyped(e.target.value)} placeholder={value ? dayLabel(value) : "Type a date…"} aria-label="Type a date" enterKeyHint="done" onKeyDown={e => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (parsed)
                        choose(parsed);
                }
            }}/>
        {parsed && <button type="button" className="dp-typed" onClick={() => choose(parsed)}>{dayLabel(parsed)} ↵</button>}
      </div>
      <div className="dp-quick" role="group" aria-label="Quick dates">
        {quick.map(q => <button key={q.key} type="button" className={toYmd(q.date) === value ? "on" : undefined} onClick={() => choose(toYmd(q.date))}>
          <WIcon d={QUICK_ICONS[q.key as keyof typeof QUICK_ICONS]} className={`dp-ic dp-ic-${q.key}`}/><span>{q.label}</span>
          {!!counts?.get(toYmd(q.date)) && <em className="dp-count" title={`${counts.get(toYmd(q.date))} due`}>{counts.get(toYmd(q.date))}</em>}
          <small>{q.key === "today" || q.key === "tomorrow" || q.key === "yesterday" ? formatDate(q.date, { weekday: "short" })
                    : formatDate(q.date, { weekday: "short", day: "numeric", month: "short" })}</small>
        </button>)}
        {clearable && value && <button type="button" onClick={() => choose("")}><WIcon d={QUICK_ICONS.none} className="dp-ic dp-ic-none"/><span>No date</span></button>}
      </div>
      <div className="dp-cal">
        <div className="dp-head">
          
          <strong aria-live="polite">{hover ? `${formatDate(fromYmd(hover)!, { weekday: "short", day: "numeric", month: "short" })}${counts?.get(hover) ? ` · ${counts.get(hover)} ${counts.get(hover) === 1 ? "task" : "tasks"}` : ""}` : monthName}</strong>
          {!past && <button type="button" className={`dp-past${showPast ? " on" : ""}`} aria-pressed={showPast} title={showPast ? "Hide past dates" : "Show past dates"} onClick={togglePast}><WIcon d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/><span>Past</span></button>}
          <button type="button" aria-label="Previous month" disabled={shownIndex <= 0} onClick={() => jumpTo(shownIndex - 1)}><WIcon d="M15 5l-7 7 7 7"/></button>
          <button type="button" className="dp-jump" aria-label="Back to this month" onClick={() => jumpTo(thisMonth)}>Today</button>
          <button type="button" aria-label="Next month" disabled={shownIndex >= months.length - 1} onClick={() => jumpTo(shownIndex + 1)}><WIcon d="M9 5l7 7-7 7"/></button>
        </div>
        <div className="dp-week" aria-hidden="true">{weekdays.map((w, i) => <span key={i}>{w}</span>)}</div>
        
        <div ref={scroller} className="dp-scroll" role="grid" aria-label="Calendar" onKeyDown={gridKey} onScroll={syncHeader} onClick={e => {
                const day = dayButton(e.target);
                if (day && !day.disabled)
                    choose(day.dataset.day!);
            }} onPointerOver={e => {
                const day = dayButton(e.target)?.dataset.day;
                if (day)
                    setHover(day);
            }} onFocus={e => {
                const day = dayButton(e.target)?.dataset.day;
                if (day)
                    setHover(day);
            }} onPointerLeave={() => setHover(null)}>
          <DayGrid months={full ? months : months.slice(firstShown, firstShown + 3)} from={full ? 0 : firstShown} value={value} counts={counts} allowPast={allowPast} noFuture={past} todayYmd={todayYmd}/>
        </div>
      </div>
      </>}
    </div>
  </>;
}
type Month = {
    first: Date;
    cells: (Date | null)[];
};
const DayGrid = memo(function DayGrid({ months, from, value, counts, allowPast, noFuture = false, todayYmd }: {
    months: Month[];
    from: number;
    value: string;
    counts?: ReadonlyMap<string, number>;
    allowPast: boolean;
    noFuture?: boolean;
    todayYmd: string;
}) {
    const thisYear = Number(todayYmd.slice(0, 4));
    return <>{months.map((m, i) => {
            const index = from + i;
            return <section key={toYmd(m.first)} data-month={index} className="dp-month">
      {index > 0 && <h5>{formatDate(m.first, { month: "short", ...(m.first.getFullYear() !== thisYear ? { year: "numeric" } : {}) })}</h5>}
      <div className="dp-grid">
        {m.cells.map((d, c) => {
                    if (!d)
                        return <span key={`b${c}`}/>;
                    const ymd = toYmd(d), past = ymd < todayYmd, isToday = ymd === todayYmd;
                    const later = noFuture && ymd > todayYmd;
                    return <button key={ymd} type="button" data-day={ymd} tabIndex={ymd === (value || todayYmd) ? 0 : -1} className={`${ymd === value ? "on" : ""}${isToday ? " today" : ""}${past && !noFuture ? " past" : ""}${later ? " out" : ""}${[0, 6].includes(d.getDay()) ? " wkend" : ""}${counts?.get(ymd) ? " marked" : ""}`} aria-label={formatDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} aria-pressed={ymd === value} disabled={later || (past && !allowPast)}>{d.getDate()}{!!counts?.get(ymd) && <i className="dp-n" aria-hidden="true">{counts.get(ymd)}</i>}</button>;
                })}
      </div>
    </section>;
        })}</>;
});

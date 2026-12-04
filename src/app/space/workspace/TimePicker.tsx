"use client";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { WIcon } from "./WIcon.tsx";
import { boundPanelPopover } from "./panel-popover.ts";
export type TimePickerProps = {
    value: string;
    onChange: (value: string) => void;
    label?: string;
    placeholder?: string;
    className?: string;
    past?: boolean;
    latest?: string;
    presets?: readonly string[];
    step?: number;
    clearable?: boolean;
    refocus?: RefObject<HTMLInputElement | null>;
};
const CLOCK = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12l3 2";
const NOW = "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z";
const BACK = "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2";
const NONE = "M6 6l12 12M18 6 6 18";
const pad = (n: number) => String(n).padStart(2, "0");
const DAY_MIN = 1440;
export const toHm = (m: number) => { const x = ((Math.round(m) % DAY_MIN) + DAY_MIN) % DAY_MIN; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
const minutesOf = (v: string): number | null => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(v);
    if (!m)
        return null;
    const h = Number(m[1]), mi = Number(m[2]);
    return h < 24 && mi < 60 ? h * 60 + mi : null;
};
export function timeLabel(v: string): string {
    const m = minutesOf(v);
    return m === null ? v : new Date(2024, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
export function parseTime(text: string, now = new Date()): string | null {
    const s = text.trim().toLowerCase().replace(/\s+/g, " ").replace(/\./g, ":");
    if (!s)
        return null;
    const at = now.getHours() * 60 + now.getMinutes();
    if (s === "now")
        return toHm(at);
    if (s === "noon" || s === "midday")
        return "12:00";
    if (s === "midnight")
        return "00:00";
    const ago = /^(\d{1,3}) ?(m|min|mins|minutes?|h|hr|hrs|hours?) ago$/.exec(s);
    if (ago)
        return toHm(at - Number(ago[1]) * (ago[2].startsWith("h") ? 60 : 1));
    const m = /^(\d{1,2})(?::?(\d{2}))? ?(a|am|a:m:|p|pm|p:m:)?$/.exec(s);
    if (!m)
        return null;
    let h = Number(m[1]);
    const mi = m[2] ? Number(m[2]) : 0;
    if (mi > 59)
        return null;
    if (m[3]) {
        if (h < 1 || h > 12)
            return null;
        h = (h % 12) + (m[3].startsWith("p") ? 12 : 0);
    }
    else if (h > 23)
        return null;
    return toHm(h * 60 + mi);
}
let twelveHour: boolean | null = null;
const usesTwelveHour = () => (twelveHour ??= new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions().hour12 ?? false);
function nearerHalf(text: string, t: string, anchor: number, allowed: (v: string) => boolean): string {
    const bare = /^(\d{1,2})(?::?(\d{2}))?$/.exec(text.trim().replace(/\./g, ":"));
    const m = minutesOf(t);
    if (!bare || m === null || !usesTwelveHour())
        return t;
    const h = Number(bare[1]);
    if (h < 1 || h > 12)
        return t;
    const am = (h % 12) * 60 + (m % 60), pm = am + 720;
    const gap = (x: number) => { const d = Math.abs(x - anchor); return Math.min(d, DAY_MIN - d); };
    const ok = [am, pm].filter((x) => allowed(toHm(x)));
    if (ok.length < 2)
        return ok.length ? toHm(ok[0]) : t;
    return toHm(gap(am) < gap(pm) ? am : pm);
}
const stepFrom = (base: number, dir: 1 | -1, fine: boolean) => Math.max(0, Math.min(DAY_MIN - 1, fine ? base + dir : dir > 0 ? Math.floor(base / 5) * 5 + 5 : Math.ceil(base / 5) * 5 - 5));
export function TimePicker({ value, onChange, label = "Time", placeholder = "Time", className, past = false, latest, presets = [], step = 15, clearable = false, refocus }: TimePickerProps) {
    const id = useId(), trigger = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false), [typed, setTyped] = useState("");
    const [built, setBuilt] = useState(false);
    const [nowMin, setNowMin] = useState(0);
    const limit = latest ? minutesOf(latest) : null;
    const allowed = (v: string) => { const m = minutesOf(v); return m !== null && (limit === null || m <= limit); };
    const parsed = useMemo(() => {
        const t = parseTime(typed);
        if (!t)
            return null;
        const near = nearerHalf(typed, t, minutesOf(value) ?? nowMin, (v) => limit === null || (minutesOf(v) ?? 0) <= limit);
        return limit === null || (minutesOf(near) ?? 0) <= limit ? near : null;
    }, [typed, limit, value, nowMin]);
    const bump = (dir: 1 | -1, fine = false) => {
        const d = new Date(), base = minutesOf(parsed ?? "") ?? minutesOf(value) ?? d.getHours() * 60 + d.getMinutes();
        const next = stepFrom(base, dir, fine);
        if (limit !== null && next > limit)
            return;
        setTyped("");
        onChange(toHm(next));
    };
    const quick = useMemo(() => {
        const back = past ? [
            { key: "now", icon: NOW, label: "Now", value: toHm(nowMin) },
            ...(nowMin >= 15 ? [{ key: "15", icon: BACK, label: "15 minutes ago", value: toHm(nowMin - 15) }] : []),
            ...(nowMin >= 60 ? [{ key: "60", icon: BACK, label: "An hour ago", value: toHm(nowMin - 60) }] : [])
        ] : [];
        return [...back, ...presets.map((p) => ({ key: `p${p}`, icon: CLOCK, label: timeLabel(p), value: p }))]
            .filter((q) => limit === null || (minutesOf(q.value) ?? 0) <= limit);
    }, [past, presets, nowMin, limit]);
    const slots = useMemo(() => (built ? Array.from({ length: Math.ceil(DAY_MIN / step) }, (_, i) => toHm(i * step)) : []), [built, step]);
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
        if (open)
            field.current?.focus({ preventScroll: true });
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
        const d = new Date();
        flushSync(() => { setBuilt(true); setTyped(""); setNowMin(d.getHours() * 60 + d.getMinutes()); });
        pop.current?.showPopover();
        place();
        const box = list.current, target = minutesOf(value) ?? d.getHours() * 60 + d.getMinutes();
        const row = box?.querySelector<HTMLElement>(`[data-slot="${toHm(Math.floor(target / step) * step)}"]`);
        if (box && row)
            box.scrollTop = Math.max(0, row.offsetTop - box.clientHeight / 3);
    };
    const returnFocus = () => { const field = refocus?.current; (field?.isConnected ? field : trigger.current)?.focus({ preventScroll: true }); };
    const choose = (v: string) => { onChange(v); pop.current?.hidePopover(); returnFocus(); };
    const listKey = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp")
            return;
        e.preventDefault();
        const rows = [...(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
        const i = rows.indexOf(document.activeElement as HTMLButtonElement);
        rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
    };
    return <>
    <button ref={trigger} type="button" className={`dp-chip tp-chip${value ? " set" : ""}${className ? ` ${className}` : ""}`} aria-label={value ? `${label}: ${timeLabel(value)}` : label} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={show} onKeyDown={(e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                e.stopPropagation();
                bump(e.key === "ArrowUp" ? 1 : -1, e.shiftKey);
            }
        }}>
      <WIcon d={CLOCK}/><span>{value ? timeLabel(value) : placeholder}</span>
    </button>
    <div ref={pop} id={id} popover="auto" role="dialog" aria-label={`Choose ${label.toLowerCase()}`} className="dp-pop tp-pop" onToggle={(e) => {
            const shown = (e as unknown as ToggleEvent).newState === "open";
            setOpen(shown);
            if (!shown)
                setBuilt(false);
        }} onKeyDown={(e) => {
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
          <input ref={field} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={value ? timeLabel(value) : "Type a time…"} aria-label="Type a time" enterKeyHint="done" onKeyDown={(e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (parsed)
                        choose(parsed);
                    else if (!typed.trim()) {
                        pop.current?.hidePopover();
                        returnFocus();
                    }
                }
                else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                    bump(e.key === "ArrowUp" ? 1 : -1, e.shiftKey);
                }
            }}/>
          {parsed && <button type="button" className="dp-typed" onClick={() => choose(parsed)}>{timeLabel(parsed)} ↵</button>}
        </div>
        <div className="tp-step" role="group" aria-label="Adjust the time">
          <button type="button" aria-label="5 minutes earlier" onClick={() => bump(-1)}>− 5 min</button>
          <button type="button" aria-label="5 minutes later" onClick={() => bump(1)}>+ 5 min</button>
        </div>
        {(quick.length > 0 || (clearable && value)) && <div className="dp-quick" role="group" aria-label="Quick times">
          {quick.map((q) => <button key={q.key} type="button" className={q.value === value ? "on" : undefined} onClick={() => choose(q.value)}>
            <WIcon d={q.icon} className={`dp-ic tp-ic-${q.key === "now" ? "now" : q.key.startsWith("p") ? "preset" : "back"}`}/><span>{q.label}</span>
            {!q.key.startsWith("p") && <small>{timeLabel(q.value)}</small>}
          </button>)}
          {clearable && value && <button type="button" onClick={() => choose("")}><WIcon d={NONE} className="dp-ic dp-ic-none"/><span>No time</span></button>}
        </div>}
        <div ref={list} className="tp-list" role="listbox" aria-label="Times" onKeyDown={listKey}>
          {slots.map((s) => <button key={s} type="button" role="option" data-slot={s} aria-selected={s === value} className={`${s === value ? "on" : ""}${s.endsWith(":00") ? " hour" : ""}`} disabled={!allowed(s)} onClick={() => choose(s)}>{timeLabel(s)}</button>)}
        </div>
      </>}
    </div>
  </>;
}

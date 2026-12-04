"use client";
import { useState, type SelectHTMLAttributes } from "react";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
import { LEADS, leadWords } from "./niches.ts";
import { WEEKDAYS, type RepeatRule, type ReminderItem } from "./schedule.ts";
export function AlertPicker({ value, onChange }: {
    value: number[];
    onChange: (v: number[]) => void;
}) {
    const available = [...LEADS.filter(([v]) => v > 0), ...value.filter(v => !LEADS.some(([n]) => n === v)).map(v => [v, leadWords(v)] as [
            number,
            string
        ])].sort((a, b) => a[0] - b[0]);
    return <fieldset className="rm-alert-picker"><legend>Early alerts</legend>
    <p>At the due time, plus up to six early alerts.</p>
    <div>{available.map(([n, label]) => <label key={n}><input type="checkbox" checked={value.includes(n)} disabled={value.length >= 6 && !value.includes(n)} onChange={e => onChange(e.target.checked ? [...value, n].sort((a, b) => b - a) : value.filter(v => v !== n))}/><span>{label}</span></label>)}</div>
  </fieldset>;
}
const Select = ({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) => <span className="ws-select"><select {...props}>{children}</select><WIcon d={CHROME.chevron}/></span>;
export function RepeatDetails({ repeat, value, onChange, care }: {
    repeat: string;
    value: RepeatRule;
    onChange: (v: RepeatRule) => void;
    care: boolean;
}) {
    const patch = (p: Partial<RepeatRule>) => onChange({ ...value, ...p });
    if (!repeat)
        return null;
    const weekly = repeat === "weekly" || repeat === "biweekly";
    return <fieldset className="rm-rule"><legend>Repeat details</legend>
    {weekly && <div className="rm-edfield"><span>On weekdays <small>(leave empty to use the start day)</small></span>
      <div className="rm-weekdays" role="group" aria-label="Repeat weekdays">{WEEKDAYS.map((d, i) => <button type="button" key={d} aria-pressed={value.weekdays?.includes(i + 1) ?? false} onClick={() => { const days = value.weekdays ?? []; const next = days.includes(i + 1) ? days.filter(n => n !== i + 1) : [...days, i + 1].sort((a, b) => a - b); patch({ weekdays: next.length ? next : undefined, afterCompletion: undefined }); }}>{d}</button>)}</div></div>}
    {repeat === "monthly" && <label className="rm-edfield"><span>Monthly pattern</span><Select aria-label="Monthly pattern" value={value.ordinal ? "weekday" : "date"} onChange={e => patch({ ordinal: e.target.value === "weekday" ? { week: 2, weekday: 2 } : undefined, afterCompletion: undefined })}><option value="date">Same date</option><option value="weekday">Weekday of the month</option></Select></label>}
    {repeat === "monthly" && value.ordinal && <div className="rm-rule-pair">
      <Select aria-label="Week of month" value={value.ordinal.week} onChange={e => patch({ ordinal: { ...value.ordinal!, week: Number(e.target.value) } })}>
        {[[1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th"], [5, "5th"], [-1, "Last"]].map(([n, l]) => <option key={n} value={n}>{l}</option>)}</Select>
      <Select aria-label="Weekday of month" value={value.ordinal.weekday} onChange={e => patch({ ordinal: { ...value.ordinal!, weekday: Number(e.target.value) } })}>{WEEKDAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</Select>
      {value.ordinal.week === 5 && <small>Months without a fifth occurrence are skipped.</small>}
    </div>}
    {care && ["daily", "weekly", "biweekly", "monthly", "yearly"].includes(repeat) && !value.weekdays && !value.ordinal && <label className="rm-check"><input type="checkbox" checked={!!value.afterCompletion} onChange={e => patch({ afterCompletion: e.target.checked || undefined })}/><span>Repeat from completion</span></label>}
    <div className="rm-rule-pair"><label className="rm-edfield"><span>Ends</span><Select aria-label="Repeat ends" value={value.endCount ? "count" : value.endDate ? "date" : "never"} onChange={e => patch({ endCount: e.target.value === "count" ? 10 : undefined, endDate: e.target.value === "date" ? new Date().toISOString().slice(0, 10) : undefined })}>
      <option value="never">Never</option><option value="count">After a number of times</option><option value="date">On a date</option></Select></label>
      {value.endCount !== undefined && <label className="rm-edfield"><span>Times</span><input aria-label="Number of occurrences" type="number" inputMode="numeric" min={1} max={10000} value={value.endCount} onChange={e => patch({ endCount: Math.max(1, Math.min(10000, Math.round(Number(e.target.value) || 1))) })}/></label>}
      {value.endDate !== undefined && <label className="rm-edfield"><span>Last date</span><input aria-label="Last repeat date" type="date" value={value.endDate} onChange={e => patch({ endDate: e.target.value })}/></label>}
    </div>
    <p>The chosen date is the first occurrence. Done and skipped occurrences count toward the limit. Changing these details starts a new count.</p>
  </fieldset>;
}
export function OccurrenceHistory({ it, word, title }: {
    it: ReminderItem;
    word: string;
    title?: string;
}) {
    const [limit, setLimit] = useState(10), [open, setOpen] = useState(false);
    const recorded = it.occurrenceLog ?? [];
    const knownDone = new Set(recorded.filter(e => e.state === "done").map(e => e.recordedAt)), knownSkip = new Set(recorded.filter(e => e.state === "skipped").map(e => e.at));
    const entries: (NonNullable<ReminderItem["occurrenceLog"]>[number] & {
        legacy?: boolean;
    })[] = [
        ...recorded, ...(it.history ?? []).filter(t => !knownDone.has(t)).map(t => ({ at: t, recordedAt: t, state: "done" as const, legacy: true })),
        ...(it.skips ?? []).filter(t => !knownSkip.has(t)).map(t => ({ at: t, recordedAt: t, state: "skipped" as const, legacy: true })),
        ...(it.done && !it.repeat && it.doneAt && !knownDone.has(it.doneAt) && !it.history?.includes(it.doneAt) ? [{ at: it.dueAt ?? it.doneAt, recordedAt: it.doneAt, state: "done" as const, legacy: true }] : [])
    ].sort((a, b) => a.recordedAt - b.recordedAt).slice(-100);
    if (!entries.length)
        return null;
    const format = (n: number) => new Date(n * 1000).toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    return <details className="rm-history" open={open} onToggle={e => setOpen(e.currentTarget.open)} onPointerDown={e => e.stopPropagation()}><summary>{title ?? `${word} log`} <span>{entries.length}</span></summary>
    {open && <><ol>{entries.slice(-limit).reverse().map((entry, i) => <li key={`${entry.recordedAt}:${i}`}><span>{entry.state === "skipped" ? "Skipped" : word} · {format(entry.recordedAt)}</span>
      {!entry.legacy && <small>Scheduled {format(entry.at)}{entry.dose ? ` · ${entry.dose}` : ""}{entry.amount ? ` · ${entry.amount}` : ""}</small>}</li>)}</ol>
    {entries.length > limit && <button type="button" onClick={() => setLimit(n => n + 20)}>Show more</button>}
    <small>Last 100 recorded occurrences per reminder. Older entries are not retained.</small></>}
  </details>;
}

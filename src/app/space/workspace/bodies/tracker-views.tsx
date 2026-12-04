'use client';
import { useState, type CSSProperties } from "react";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { logValueOf, type ExpenseEntryFields, type Goal, type ToolOptions } from "../tools.ts";
import { TOOL_HUES, hueAt, toolColor } from "../tool-palette.ts";
import { clock, dayName, faceOf, fmtValue, localDay, trackerLook } from "../tracker-format.ts";
import { MoodFace } from "./tracker-kit.tsx";
export type Entry = ExpenseEntryFields & {
    id: string;
    at: number;
    value: number | null;
    tag: string | null;
    text: string | null;
    from?: number | null;
    rating?: number | null;
    by?: string | null;
};
export type Series = {
    day: string;
    at: number;
    total: number;
    count: number;
    last: number | null;
}[];
type Point = {
    value: number;
    at: number;
};
export type TagStat = {
    tag: string;
    total: number;
    count: number;
    today: number;
    streak: number;
    best: number;
    last7: number[];
    latest: Point | null;
    change: number | null;
    done: boolean;
};
export type Summary = {
    unit: string;
    sums: boolean;
    change: number | null;
    total: number;
    count: number;
    today: number;
    goal: Goal | null;
    progress: number | null;
    left: number | null;
    start: number | null;
    reached?: boolean;
    window: {
        from: number;
        to: number;
    } | null;
    streak: number;
    best?: number;
    stats?: {
        days: number;
        avg: number | null;
        bestDay: {
            day: string;
            value: number;
        } | null;
        low: Point | null;
        high: Point | null;
        first: Point | null;
        week: number;
        lastWeek: number;
        lastWeekSoFar?: number;
        month: number;
        lastMonth: number;
        change7: number | null;
        change30: number | null;
        change90: number | null;
    };
    tagStats?: TagStat[];
    tagSeries?: Record<string, {
        day: string;
        at: number;
        last: number;
    }[]>;
    latest: Entry | null;
    series: Series;
    tags: {
        tag: string;
        value: number;
    }[];
    entries: Entry[];
    hours?: number[];
    tagDaily?: Record<string, number[]>;
    longest?: number;
};
const hueStyle = (hex: string | null | undefined): CSSProperties | undefined => hex ? { ['--tk-hue' as string]: hex } : undefined;
export const tagHue = (tag: string, tags: readonly string[]) => {
    const i = tags.indexOf(tag);
    return toolColor(hueAt(i >= 0 ? i : [...tag].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7)).hex);
};
export const logHue = (tag: string, tags: readonly string[], accentHue = 'rose') => {
    const i = tags.indexOf(tag);
    if (i === 0)
        return 'var(--tk-accent)';
    const pool = TOOL_HUES.filter((h) => h.id !== accentHue);
    const k = i > 0 ? i - 1 : [...tag].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7);
    return toolColor(pool[k % pool.length].hex);
};
export const entryHue = (tag: string, tags: readonly string[], o: ToolOptions) => trackerLook(o) === 'log' ? logHue(tag, tags) : tagHue(tag, tags);
export function EntryList({ entries, o, tags, today, onEdit, onDrop }: {
    entries: Entry[];
    o: ToolOptions;
    tags: string[];
    today: string;
    onEdit?: (e: Entry) => void;
    onDrop?: (e: Entry) => void;
}) {
    const sums = logValueOf(o.value).sums;
    const [visible, setVisible] = useState(100);
    const days = new Map<string, Entry[]>();
    for (const e of [...entries].sort((a, b) => b.at - a.at)) {
        const k = localDay(e.at);
        const rows = days.get(k);
        if (rows)
            rows.push(e);
        else
            days.set(k, [e]);
    }
    let remaining = visible;
    if (!days.size)
        return <p className="tk-empty">No entries match this view.</p>;
    return <div className="tk-entries">
    {[...days.entries()].map(([day, rows]) => {
            const shown = rows.slice(0, Math.max(0, remaining));
            remaining -= shown.length;
            return !shown.length ? null : <section key={day}>
      <h4><span>{dayName(day, today)}</span>{sums && rows.length > 1 && <b>{fmtValue(rows.reduce((n, r) => n + (r.value ?? 0), 0), o)}</b>}</h4>
      {shown.map(e => {
                    const face = o.value === 'scale' ? faceOf(e.value) : null;
                    return <div key={e.id} className="tk-entry">
          <b className="tk-entry-v">{face ? <MoodFace n={face.n} className="tk-entryface"/> : null}{e.value === null ? '–' : o.value === 'yesno' ? '✓' : fmtValue(e.value, o)}</b>
          {e.tag && <span className="tk-tagpill" style={hueStyle(tagHue(e.tag, tags))}>{e.tag}</span>}
          {e.rating ? <span className="tk-stars" aria-label={`${e.rating} of 5 stars`}>{'★'.repeat(e.rating)}</span> : null}
          {(e.description || e.payer || e.text) && <span className="tk-entry-note">{[e.description, e.payer ? `Paid by ${e.payer}` : null, e.text].filter(Boolean).join(' · ')}</span>}
          <time>{e.from ? `${clock(e.from)} – ${clock(e.at)}` : clock(e.at)}</time>
          {onEdit && <button type="button" className="tk-ex" title="Edit this entry" aria-label="Edit this entry" onClick={() => onEdit(e)}><WIcon d={CHROME.pencil}/></button>}
          {onDrop && <button type="button" className="tk-ex" title="Remove this entry" aria-label="Remove this entry" onClick={() => onDrop(e)}><WIcon d={CHROME.close}/></button>}
        </div>;
                })}
    </section>;
        })}
    {entries.length > visible && <button type="button" className="tk-link" onClick={() => setVisible(n => n + 100)}>Show more entries</button>}
  </div>;
}

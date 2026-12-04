"use client";
import type { ToolOptions } from "../tools.ts";
import { matchesQuery } from "../tool-experience.ts";
import { trackerLook } from "../tracker-format.ts";
import { HistoryPage, rangeDays, type RangeId } from "./tracker-history.tsx";
import { StatsPage } from "./tracker-stats.tsx";
import type { Entry, Summary } from "./tracker-views.tsx";
import "./tracker.css";
const TIMER_LOG: ToolOptions = { value: "minutes", view: "bars", modules: ["stats", "streaks"] };
const LOOK = trackerLook(TIMER_LOG);
export default function TimerPages({ page, sum, range, onRange, today, query, onQuery, onExport, onDrop, hideRange }: {
    page: "history" | "stats";
    hideRange?: boolean;
    sum: Summary;
    range: RangeId;
    onRange: (r: RangeId) => void;
    today: string;
    query: string;
    onQuery: (q: string) => void;
    onExport: (entries: Entry[]) => void;
    onDrop?: (e: Entry) => void;
}) {
    const allEntries = sum.entries ?? [];
    const entries = allEntries.filter(e => matchesQuery(query, e.value, e.text, new Date(e.at * 1000).toLocaleString()));
    return page === "history"
        ? <HistoryPage hideRange={hideRange} sum={sum} opts={TIMER_LOG} look={LOOK} range={range} onRange={onRange} today={today} tags={[]} entries={entries} query={query} onQuery={onQuery} onExport={() => onExport(entries)} onDrop={onDrop}/>
        : <StatsPage sum={sum} opts={TIMER_LOG} look={LOOK} days={rangeDays(range)} today={today} tags={[]} entries={allEntries} timer/>;
}

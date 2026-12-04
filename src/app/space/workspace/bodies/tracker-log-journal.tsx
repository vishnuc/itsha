'use client';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { CHROME, MENU_ICON } from "../icons.ts";
import { WIcon } from "../WIcon.tsx";
import { keepKeyboard } from "../phone-viewport.ts";
import { clock, dayName, faceOf, fmtValue, localDay } from "../tracker-format.ts";
import { logValueOf, type ToolOptions } from "../tools.ts";
import { RowMenu } from "./RowMenu.tsx";
import { Card, MoodFace } from "./tracker-kit.tsx";
import { entryHue, type Entry } from "./tracker-views.tsx";
import "./tracker-log-journal.css";
export default function LogJournal({ entries, opts, tags, today, onHistory, onEdit, onDrop, onReuse, history, ratingLabel = 'Quality' }: {
    ratingLabel?: string;
    entries: Entry[];
    opts: ToolOptions;
    tags: string[];
    today: string;
    onHistory: () => void;
    onEdit?: (entry: Entry) => void;
    onDrop?: (entry: Entry) => void;
    onReuse?: (entry: Entry) => void;
    history?: {
        query: string;
        onQuery: (query: string) => void;
        onExport: () => void;
    };
}) {
    const [expanded, setExpanded] = useState<string | null>(null);
    const journalId = useId();
    const searchInput = useRef<HTMLInputElement>(null);
    const [visible, setVisible] = useState(50);
    useEffect(() => { setVisible(50); }, [history?.query]);
    const sorted = useMemo(() => [...entries].sort((a, b) => b.at - a.at || b.id.localeCompare(a.id)), [entries]);
    const recent = sorted.slice(0, history ? visible : 3);
    if (!recent.length && !history)
        return null;
    let previousDay = '';
    return <Card title={history ? `Entries · ${entries.length.toLocaleString()}` : 'Recent entries'} className="tkl-journal" action={history
            ? <button type="button" {...keepKeyboard} className="tkl-link" disabled={!entries.length} onClick={history.onExport}>Export CSV</button>
            : <button type="button" {...keepKeyboard} className="tkl-link" onClick={onHistory}>History<WIcon d={CHROME.history}/></button>}>
    {history && <div className="tool-search"><div className="tool-search-field">
      <WIcon d="M21 21l-5-5M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14"/>
      <input ref={searchInput} data-view-control type="search" aria-label="Search entries" placeholder="Search entries" value={history.query} onChange={e => history.onQuery(e.target.value)} onKeyDown={e => {
                if (e.key === 'Escape' && history.query) {
                    e.preventDefault();
                    e.stopPropagation();
                    history.onQuery('');
                }
            }}/>
      {history.query && <button type="button" {...keepKeyboard} aria-label="Clear search" onClick={() => { history.onQuery(''); searchInput.current?.focus({ preventScroll: true }); }}><WIcon d={CHROME.close}/></button>}
    </div>{history.query.trim() && <span className="tool-search-count" role="status">{entries.length.toLocaleString()} found</span>}</div>}
    {!recent.length && <p className="tk-empty">{history?.query.trim() ? 'No entries match this search.' : 'No entries in this range.'}</p>}
    {recent.map(entry => {
            const day = localDay(entry.at), heading = day !== previousDay;
            previousDay = day;
            const face = opts.value === 'scale' ? faceOf(entry.value) : null;
            const value = entry.value === null ? 'Note' : opts.value === 'yesno' ? 'Logged' : face?.name ?? fmtValue(entry.value, opts);
            const hue = entry.tag ? entryHue(entry.tag, tags, opts) : undefined;
            const noteId = `${journalId}-${entry.id}`;
            return <div key={entry.id} className="tkl-group">
        {heading && <h4>{dayName(day, today)}</h4>}
        <article className="tkl-entry" style={hue ? { '--tkl-hue': hue } as CSSProperties : undefined}>
          <div className="tkl-value">{face && <MoodFace n={face.n}/>}<b>{value}</b>{entry.tag && <span className="tkl-tag">{entry.tag}</span>}</div>
          <time dateTime={new Date(entry.at * 1000).toISOString()} title={new Date(entry.at * 1000).toLocaleString()}>{clock(entry.at)}</time>
          {entry.from && <p className="tkl-span">{localDay(entry.from) !== day ? `${dayName(localDay(entry.from), today)}, ` : ''}{clock(entry.from)} – {clock(entry.at)}</p>}
          {entry.rating ? <span className="tkl-quality" aria-label={`${ratingLabel} ${entry.rating} of 5`}>{ratingLabel} {entry.rating}/5</span> : null}
          {entry.text && <div className="tkl-note">
            <p id={noteId} className={expanded === entry.id ? 'expanded' : undefined}>{entry.text}</p>
            {(entry.text.length > 75 || entry.text.includes('\n')) && <button type="button" {...keepKeyboard} className="tkl-link" aria-expanded={expanded === entry.id} aria-controls={noteId} onClick={() => setExpanded(expanded === entry.id ? null : entry.id)}>{expanded === entry.id ? 'Show less' : 'Read note'}</button>}
          </div>}
          {(onEdit || onDrop || onReuse) && <div className="tkl-actions">
            {onReuse && opts.value !== 'yesno' && opts.value !== 'scale' && logValueOf(opts.value).sums && <button type="button" {...keepKeyboard} className="tkl-link" onClick={() => onReuse(entry)}><WIcon d={CHROME.plus}/>Use again</button>}
            
            <RowMenu name={`${value}, ${dayName(day, today)}`} className="tkl-more" actions={[
                        ...(onEdit ? [{ label: 'Edit', icon: MENU_ICON.edit, onSelect: () => onEdit(entry) }] : []),
                        ...(onDrop ? [{ label: 'Delete', icon: MENU_ICON.delete, danger: true, onSelect: () => onDrop(entry) }] : [])
                    ]}/>
          </div>}
        </article>
      </div>;
        })}
    {history && entries.length > visible && <button type="button" {...keepKeyboard} className="tkl-link" onClick={() => setVisible(n => n + 50)}>Show more entries</button>}
  </Card>;
}

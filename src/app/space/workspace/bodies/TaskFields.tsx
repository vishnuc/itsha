'use client';
import type { Item } from "../items.ts";
import { peopleOn } from "../space-access.ts";
import { dependencyError, type TaskDetails, type TaskRecurrence } from "../todo-details.ts";
import { DateTimeField } from "../DateTimeField.tsx";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
const dateValue = (value: number | null | undefined) => {
    if (!value)
        return '';
    const d = new Date(value * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const instant = (s: string) => s ? Math.floor(new Date(s).getTime() / 1000) : null;
export default function TaskFields({ item, items, features, value, onChange }: {
    item: Item;
    items: Item[];
    features: readonly string[];
    value: TaskDetails;
    onChange: (patch: TaskDetails) => void;
}) {
    const has = (key: string) => features.includes(key);
    const recurrence = value.recurrence;
    const setRepeat = (patch: Partial<TaskRecurrence>) => onChange({ recurrence: { every: 1, unit: 'day', afterCompletion: false, weekdays: [], timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...recurrence, ...patch } });
    return <div className="task-fields">
    {has('notes') && <><label>Notes<textarea aria-label="Task notes" rows={3} maxLength={6000} placeholder="Instructions, context, ideas…" value={value.notes ?? ''} onChange={e => onChange({ notes: e.target.value })}/></label><label>Reference links<textarea aria-label="Task links" rows={2} placeholder="https://… (one per line)" value={(value.links ?? []).join('\n')} onChange={e => onChange({ links: e.target.value.split('\n') })}/></label><div className="task-links">{(value.links ?? []).filter(url => /^https?:\/\//i.test(url)).map((url, i) => <a key={i} href={url} target="_blank" rel="noopener noreferrer">Open reference {i + 1} ↗</a>)}</div></>}
    {has('tags') && <label>Tags<input aria-label="Task tags" placeholder="Work, Errands (up to 8)" value={(value.tags ?? []).join(',')} onChange={e => onChange({ tags: e.target.value.split(',') })}/></label>}
    
    {has('schedule') && <div className="wt-editor-field"><span>Do on</span><DateTimeField value={dateValue(value.scheduledAt)} onChange={v => onChange({ scheduledAt: instant(v) })} label="Task schedule" clearable/></div>}
    {has('remind') && <div className="wt-editor-field"><span>Remind me</span><DateTimeField value={dateValue(value.remindAt)} onChange={v => onChange({ remindAt: instant(v) })} label="Task reminder" clearable/><small>Alerts while this list is open.</small></div>}
    {has('assign') && <label>Assigned to<span className="ws-select"><select aria-label="Task assignee" value={value.assignee ?? ''} onChange={e => onChange({ assignee: e.target.value || null })}><option value="">Unassigned</option>{value.assignee && !peopleOn().some(p => p.id === value.assignee) && <option value={value.assignee}>Previously assigned member</option>}{peopleOn().map(p => <option key={p.id} value={p.id}>{p.name || p.username || 'Member'}</option>)}</select><WIcon d={CHROME.chevron}/></span><small>People on this Space who can access this list.</small></label>}
    {has('dependencies') && <fieldset className="task-dependencies"><legend>Waiting on</legend><small>Complete these tasks before this one.</small>{items.filter(x => x.id !== item.id && !x.id.startsWith('tmp_')).map(x => { const checked = (value.blockedBy ?? []).includes(x.id); const error = checked ? null : dependencyError(item.id, [...(value.blockedBy ?? []), x.id], items); return <label key={x.id} title={error ?? undefined}><input type="checkbox" aria-label={`Wait for ${x.text}`} checked={checked} disabled={!!error} onChange={() => onChange({ blockedBy: checked ? (value.blockedBy ?? []).filter(id => id !== x.id) : [...(value.blockedBy ?? []), x.id] })}/><span>{x.text}{x.done ? ' · Completed' : ''}</span></label>; })}{items.length < 2 && <p>Add another task to link a dependency.</p>}</fieldset>}
    {has('routine') && <fieldset className="task-repeat"><legend>Repeat</legend><label>Pattern<span className="ws-select"><select aria-label="Task repeat pattern" value={!recurrence ? 'none' : recurrence.weekdays.length ? 'weekdays' : recurrence.afterCompletion ? 'after' : 'schedule'} onChange={e => e.target.value === 'none' ? onChange({ recurrence: null }) : setRepeat({ afterCompletion: e.target.value === 'after', weekdays: e.target.value === 'weekdays' ? [1, 2, 3, 4, 5] : [], unit: e.target.value === 'weekdays' ? 'week' : recurrence?.unit ?? 'day' })}><option value="none">Does not repeat</option><option value="schedule">On a schedule</option><option value="weekdays">Selected weekdays</option><option value="after">After completion</option></select><WIcon d={CHROME.chevron}/></span></label>{recurrence && <><div className="task-interval"><label>Every<input aria-label="Repeat interval" type="number" min={1} max={365} value={recurrence.every} onChange={e => setRepeat({ every: Number(e.target.value) })}/></label><label>Unit<span className="ws-select"><select aria-label="Repeat unit" value={recurrence.unit} disabled={!!recurrence.weekdays.length} onChange={e => setRepeat({ unit: e.target.value as 'day' | 'week' })}><option value="day">days</option><option value="week">weeks</option></select><WIcon d={CHROME.chevron}/></span></label></div>{!!recurrence.weekdays.length && <div className="task-weekdays" role="group" aria-label="Repeat weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, i) => <button type="button" key={day} aria-pressed={recurrence.weekdays.includes(i)} onClick={() => {
                            const days = recurrence.weekdays.includes(i) ? recurrence.weekdays.filter(d => d !== i) : [...recurrence.weekdays, i];
                            if (days.length)
                                setRepeat({ weekdays: days });
                        }}>{day}</button>)}</div>}<small>Uses {recurrence.timeZone}. Missed occurrences are skipped.</small></>}</fieldset>}
    {!!item.completionCount && <details className="task-history"><summary>Completion history · {item.completionCount}</summary><small>Most recent 100 completions</small><ol>{[...(item.history ?? [])].reverse().map((at, i) => <li key={i}>{new Date(at * 1000).toLocaleString()}</li>)}</ol></details>}
  </div>;
}

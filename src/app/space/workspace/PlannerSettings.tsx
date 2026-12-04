'use client';
import { PLANNER_MODULES, plannerModuleName, renameColMeta, slotRenames, type Feature, type GridRows, type ListView, type PlannerModule, type ToolOptions } from "./tools.ts";
import { Choice, Group, Row, Switch } from "./TrackerSettings.tsx";
import { LOOK_NAMES, looksThatFit, plannerLook } from "./planner-format.ts";
import { DatePicker } from "./DatePicker.tsx";
import { SaveTemplate } from "./bodies/planner/library.tsx";
const LAYOUT_NAME: Partial<Record<ListView, string>> = { grid: 'Week or day grid', board: 'Board', list: 'List with dates', calendar: 'Month calendar' };
function Text({ label, hint, k, text, setText, commit, placeholder, max = 500, number }: {
    label: string;
    hint?: string;
    k: string;
    text: Record<string, string>;
    setText: (k: string, v: string) => void;
    commit?: (k: string) => void;
    placeholder?: string;
    max?: number;
    number?: boolean;
}) {
    return <Row label={label} hint={hint}><input className="pl-in" aria-label={label} maxLength={max} inputMode={number ? 'numeric' : undefined} value={text[k] ?? ''} placeholder={placeholder} onChange={e => setText(k, e.target.value)} onBlur={() => commit?.(k)} onKeyDown={e => {
            if (e.key === 'Enter' && commit) {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
            }
        }}/></Row>;
}
export const plannerText = (o: ToolOptions): Record<string, string> => ({
    slots: (o.grid?.cols ?? ['Plan']).join(', '), sections: (o.sections ?? ['To do', 'Doing', 'Done']).join(', '), wip: o.wip ? String(o.wip) : '',
});
const split = (v: string | undefined) => (v ?? '').split(',').map(s => s.trim()).filter(Boolean);
export function plannerTextPatch(k: string, text: Record<string, string>, o: ToolOptions): Partial<ToolOptions> | null {
    if (k === 'slots') {
        const cols = split(text.slots).slice(0, 8);
        return cols.length ? { grid: { ...o.grid, rows: o.grid?.rows ?? 'week', cols, colMeta: renameColMeta(o.grid?.colMeta, slotRenames(o.grid?.cols ?? [], split(text.slots))) } } : null;
    }
    if (k === 'sections') {
        const xs = split(text.sections).slice(0, 8);
        return xs.length ? { sections: xs } : null;
    }
    if (k === 'wip')
        return { wip: Math.max(0, Math.min(99, Math.round(Number(text.wip) || 0))) };
    return null;
}
export default function PlannerSettings({ o, text, setOptions, setText, commit, extra, toolId }: {
    o: ToolOptions;
    text: Record<string, string>;
    setOptions: (patch: Partial<ToolOptions>) => void;
    setText: (k: string, v: string) => void;
    commit?: (k: string) => void;
    extra?: React.ReactNode;
    toolId?: string;
}) {
    const view = o.listView ?? 'grid', rows: GridRows = o.grid?.rows ?? 'week', features = o.features ?? [];
    const modules = new Set(o.modules ?? []);
    const toggle = (id: PlannerModule, on: boolean) => setOptions({ modules: on ? [...modules, id] : [...modules].filter(m => m !== id) });
    const feature = (id: Feature, on: boolean) => setOptions({ features: on ? [...features, id] : features.filter(f => f !== id), ...(id === 'routine' && on && !o.reset ? { reset: rows === 'day' ? 'daily' : 'weekly' } : {}) });
    const groups = [...new Set(PLANNER_MODULES.map(m => m.group))];
    const look = plannerLook(o), looks = looksThatFit(o, look);
    const setRange = (start: string, end: string) => {
        if (start)
            setOptions({ range: { start, end: end && end >= start ? end : start } });
    };
    return <div className="todo-module-rows tk-settings">
    <Group title="Layout">
      
      <Choice label="Layout" value={view} onChange={x => setOptions({ listView: x as ListView, ...(x === 'grid' && !o.grid ? { grid: { rows: 'week', cols: ['Plan'] } } : {}) })}>
        {(['grid', 'board', 'list', 'calendar'] as const).map(x => <option key={x} value={x}>{LAYOUT_NAME[x]}</option>)}
      </Choice>
      {looks.length > 1 && <Choice label="View" value={look} onChange={v => setOptions({ look: v as typeof look })}>
        {looks.map(l => <option key={l} value={l}>{LOOK_NAMES[l]}</option>)}
      </Choice>}
      {view === 'grid' && <>
        <Choice label="Rows" value={rows} onChange={r => setOptions({ grid: { ...o.grid, rows: r as GridRows, cols: o.grid?.cols ?? ['Plan'], workweek: r === 'week' && o.grid?.workweek ? true : undefined } })}>
          <option value="week">The week</option><option value="day">One day</option>
        </Choice>
        <Text label="Slots" hint="The columns — meals, periods, parts of the day. Comma-separated, up to 8." k="slots" text={text} setText={setText} commit={commit} placeholder="Breakfast, Lunch, Dinner"/>
        {rows === 'week' && <Switch label="Monday to Friday only" hint="Hide the weekend — a school timetable." on={!!o.grid?.workweek} onChange={on => setOptions({ grid: { ...o.grid, rows: 'week', cols: o.grid?.cols ?? ['Plan'], workweek: on || undefined } })}/>}
      </>}
      {view === 'board' && <>
        <Text label="Columns" hint="Comma-separated, up to 8." k="sections" text={text} setText={setText} commit={commit} placeholder="To do, Doing, Done"/>
        <Text label="Cards per column" hint="Blank or 0 for no limit." k="wip" text={text} setText={setText} commit={commit} placeholder="No limit" number max={2}/>
      </>}
    </Group>
    {o.period === 'range' && <Group title="Dates">
      <Row label="First day"><DatePicker value={o.range?.start ?? ''} onChange={v => setRange(v, o.range?.end ?? '')} label="First day" placeholder="Choose" clearable={false}/></Row>
      <Row label="Last day"><DatePicker value={o.range?.end ?? ''} onChange={v => setRange(o.range?.start ?? v, v)} label="Last day" placeholder="Choose" clearable={false}/></Row>
    </Group>}
    {view === 'grid' ? groups.map(g => <Group key={g} title={g}>
      {PLANNER_MODULES.filter(m => m.group === g).map(m => {
                const copy = plannerModuleName(m.id, rows);
                return <Switch key={m.id} label={copy.name} hint={copy.hint} on={modules.has(m.id)} onChange={on => toggle(m.id, on)}/>;
            })}
      {g === 'Lines' && <>
        <Switch label="Amount" hint="A small amount beside a line — servings, portions." on={features.includes('qty')} onChange={on => feature('qty', on)}/>
        <div className="pl-fold">
          <Switch label="Ticks clear" hint="Repeating lines start unticked again each day or week." on={features.includes('routine')} onChange={on => feature('routine', on)}/>
          {features.includes('routine') && <Choice label="Clear" value={o.reset ?? 'weekly'} onChange={r => setOptions({ reset: r as 'daily' | 'weekly' | 'monthly' })}><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option></Choice>}
        </div>
      </>}
    </Group>) : <Group title="Lines">
      <Switch label="Deadlines" hint="A date on each line." on={features.includes('due')} onChange={on => feature('due', on)}/>
      <Switch label="Priority" hint="Mark a line High, Medium or Low." on={features.includes('priority')} onChange={on => feature('priority', on)}/>
      {view === 'list' && <Switch label="Sections" hint="Group lines under headings." on={features.includes('sections')} onChange={on => feature('sections', on)}/>}
      {view === 'list' && features.includes('sections') && <Text label="Sections" hint="Comma-separated, up to 8." k="sections" text={text} setText={setText} commit={commit} placeholder="This month, Next month, Later"/>}
    </Group>}
    {extra}
    {toolId && <SaveTemplate toolId={toolId}/>}
    <p className="pl-footer">Change modules anytime. Turning one off keeps what you planned.</p>
  </div>;
}

'use client';
import type { ReactNode } from "react";
import Choice from "./Choice.tsx";
import { GOAL_PERIODS, LOG_VALUES, LOG_VIEWS, logValueName, logValueOf, trackerModuleName, trackerModulesFor, type GoalKind, type GoalPeriod, type LogValue, type LogView, type ToolOptions, type TrackerModule } from "./tools.ts";
import { trackerText, trackerTextPatch } from "./tool-create.ts";
import type { FieldCheck } from "./field-errors.tsx";
export { trackerText, trackerTextPatch };
export { Choice };
export const LOG_VIEW_NAME: Record<LogView, string> = { ring: 'Ring', trend: 'Trend line', bars: 'Bars', calendar: 'Calendar', list: 'Entries' };
const PERIOD_NAME: Record<GoalPeriod, string> = { day: 'Every day', week: 'Every week', month: 'Every month', year: 'Every year', total: 'In total' };
const KIND_COPY: Record<GoalKind, {
    name: string;
    hint: string;
}> = {
    min: { name: 'At least', hint: 'Fill up to a target — water, steps, pages.' },
    max: { name: 'At most', hint: 'Stay under a limit — a budget, caffeine.' },
    reach: { name: 'Reach', hint: 'Arrive at a reading — a goal weight.' },
};
export function Row({ label, hint, children }: {
    label: string;
    hint?: string;
    children: ReactNode;
}) {
    return <label className="pl-row"><span className="pl-label">{label}{hint && <small>{hint}</small>}</span>{children}</label>;
}
export function Switch({ label, hint, on, onChange }: {
    label: string;
    hint?: string;
    on: boolean;
    onChange: (on: boolean) => void;
}) {
    return <Row label={label} hint={hint}><span className="pl-switch"><input type="checkbox" role="switch" aria-label={label} checked={on} onChange={e => onChange(e.target.checked)}/><i aria-hidden="true"/></span></Row>;
}
export function Group({ title, children }: {
    title: string;
    children: ReactNode;
}) {
    return <section className="todo-module-group"><h4 className="pl-h">{title}</h4><div className="pl-group">{children}</div></section>;
}
function Text({ label, hint, k, text, setText, commit, placeholder, number, max = 500, check }: {
    label: string;
    hint?: string;
    k: string;
    text: Record<string, string>;
    setText: (k: string, v: string) => void;
    commit?: (k: string) => void;
    placeholder?: string;
    number?: boolean;
    max?: number;
    check?: FieldCheck;
}) {
    return <><Row label={label} hint={hint}><input className="pl-in" aria-label={label} maxLength={max} inputMode={number ? 'decimal' : undefined} value={text[k] ?? ''} placeholder={placeholder} onChange={e => setText(k, e.target.value)} onBlur={() => commit?.(k)} onKeyDown={e => {
            if (e.key === 'Enter' && commit) {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
            }
        }} {...check?.field(k)}/></Row>
    {check?.message(k, 'pl-error')}</>;
}
export default function TrackerSettings({ o, text, setOptions, setText, commit, check }: {
    o: ToolOptions;
    text: Record<string, string>;
    setOptions: (patch: Partial<ToolOptions>) => void;
    setText: (k: string, v: string) => void;
    commit?: (k: string) => void;
    check?: FieldCheck;
}) {
    const v = logValueOf(o.value), modules = new Set(o.modules ?? []);
    const kind: GoalKind = o.goal?.kind ?? 'min';
    const kinds: GoalKind[] = v.sums ? ['min', 'max'] : ['reach', 'min', 'max'];
    const toggle = (id: TrackerModule, on: boolean) => setOptions({ modules: on ? [...modules, id] : [...modules].filter(m => m !== id) });
    const list = trackerModulesFor(o.value);
    const groups = [...new Set(list.map(m => m.group))];
    const unit = text.unit || v.unit;
    return <div className="todo-module-rows tk-settings">
    <Group title="What it measures">
      <Choice label="Measure" hint={v.sums ? 'Adds up: the day’s total is the answer.' : 'A reading: the latest one is the answer.'} value={o.value ?? 'count'} onChange={x => {
            const next = logValueOf(x as LogValue);
            if (!text.unit || text.unit === v.unit)
                setText('unit', next.unit);
            setOptions({ value: x as LogValue, ...(!text.unit || text.unit === v.unit ? { unit: next.unit } : {}),
                ...(o.goal && !next.sums !== !v.sums ? { goal: { ...o.goal, kind: next.sums ? (kind === 'reach' ? 'min' : kind) : 'reach', per: next.sums ? o.goal.per : 'total' } } : {}) });
        }}>
        {LOG_VALUES.map(x => <option key={x.id} value={x.id}>{x.id === v.id ? logValueName(x.id, unit) : x.name}</option>)}
      </Choice>
      <Text label="Unit" hint="Shown beside every number. £, $ and ₹ go in front." k="unit" text={text} setText={setText} commit={commit} placeholder={v.unit || 'none'} max={12}/>
      <Choice label="History shows as" value={(o.view as LogView) ?? 'bars'} onChange={x => setOptions({ view: x as LogView })}>
        {LOG_VIEWS.map(x => <option key={x} value={x}>{LOG_VIEW_NAME[x]}</option>)}
      </Choice>
    </Group>
    <Group title="Goal">
      <Switch label="Goal" hint={o.goal ? KIND_COPY[kind].hint : 'Aim for a target, stay under a limit, or reach a number.'} on={!!o.goal} onChange={on => setOptions({ goal: on ? { per: v.sums ? 'day' : 'total', target: Number(text.goal) || 1, ...(v.sums ? {} : { kind: 'reach' as const }) } : null })}/>
      {o.goal && <>
        <Choice label="Type" value={kind} onChange={k => setOptions({ goal: { ...o.goal!, kind: k as GoalKind, ...(k === 'reach' ? { per: 'total' as const } : {}) } })}>
          {kinds.map(k => <option key={k} value={k}>{KIND_COPY[k].name}</option>)}
        </Choice>
        <Text label={kind === 'max' ? 'Limit' : 'Target'} hint={unit ? `In ${unit}.` : undefined} k="goal" text={text} setText={setText} commit={commit} placeholder="e.g. 2000" number max={16} check={check}/>
        {kind !== 'reach' && <Choice label="Counts" value={o.goal.per} onChange={per => setOptions({ goal: { ...o.goal!, per: per as GoalPeriod } })}>
          {GOAL_PERIODS.map(p => <option key={p} value={p}>{PERIOD_NAME[p]}</option>)}
        </Choice>}
        {kind === 'reach' && <Text label="Starting from" hint="Blank uses your first entry." k="from" text={text} setText={setText} commit={commit} placeholder="First entry" number max={16}/>}
      </>}
    </Group>
    {groups.map(g => <Group key={g} title={g}>
      {list.filter(m => m.group === g).map(m => {
                const copy = trackerModuleName(m.id, o.value, modules.has('streaks'));
                return <div key={m.id} className="pl-fold">
          <Switch label={copy.name} hint={copy.hint} on={modules.has(m.id)} onChange={on => toggle(m.id, on)}/>
          {m.id === 'quick' && modules.has('quick') && <Text label="Amounts" hint="Comma-separated, up to six." k="quick" text={text} setText={setText} commit={commit} placeholder={v.quick.join(', ') || '1, 5, 10'} max={80}/>}
          {m.id === 'categories' && modules.has('categories') && <Text label={o.value === 'yesno' && modules.has('streaks') ? 'Habit names' : 'Category names'} hint="Comma-separated, up to 12. Start one with an emoji for an icon." k="tags" text={text} setText={setText} commit={commit} placeholder={o.value === 'yesno' && modules.has('streaks') ? 'Walk, Read, Stretch' : o.value === 'yesno' ? 'Cramps, Headache' : '🍔 Food, 🚌 Transport'}/>}
        </div>;
            })}
    </Group>)}
    <p className="pl-footer">Change modules anytime. Turning one off keeps what you logged.</p>
  </div>;
}

'use client';
import type { ReactNode } from "react";
import { LIST_FEATURES, type Feature } from "./tools.ts";
import { TASK_GROUPS, TASK_NOUN, inListWords } from "./todo-details.ts";
export default function TodoModules({ features, onChange, variant = 'cards', extras, noun = TASK_NOUN }: {
    features: Feature[];
    onChange: (features: Feature[]) => void;
    variant?: 'cards' | 'rows';
    extras?: Partial<Record<string, ReactNode>>;
    noun?: readonly [
        string,
        string
    ];
}) {
    const say = (text: string) => inListWords(text, noun);
    const toggle = (id: Feature) => onChange(features.includes(id) ? features.filter(x => x !== id) : [...features, id]);
    const of = (ids: readonly string[]) => LIST_FEATURES.filter(f => ids.includes(f.id));
    if (variant === 'rows')
        return <div className="todo-module-rows">{TASK_GROUPS.map(group => <section key={group.name} className="todo-module-group"><h4 className="pl-h">{say(group.name)}</h4><div className="pl-group">{of(group.ids).map(f => <label className="pl-row" key={f.id}><span className="pl-label">{f.name}<small>{say(f.hint)}</small></span><span className="pl-switch"><input type="checkbox" role="switch" aria-label={f.name} checked={features.includes(f.id)} onChange={() => toggle(f.id)}/><i aria-hidden="true"/></span></label>)}{extras?.[group.name]}</div></section>)}<p className="pl-footer">Change modules anytime. Turning one off keeps its saved values.</p></div>;
    return <div className="todo-module-picker">{TASK_GROUPS.map(group => <fieldset key={group.name}><legend>{say(group.name)}</legend><div className="tw-pmods">{of(group.ids).map(f => <label className={`tw-pmod${features.includes(f.id) ? ' on' : ''}`} key={f.id}><input type="checkbox" checked={features.includes(f.id)} onChange={() => toggle(f.id)}/><span><strong>{f.name}</strong><small>{say(f.hint)}</small></span></label>)}</div></fieldset>)}<p className="tw-phint">Change modules anytime. Turning one off keeps its saved values.</p></div>;
}

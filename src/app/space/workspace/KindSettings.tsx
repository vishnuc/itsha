'use client';
import { Fragment } from "react";
import type { FieldCheck } from "./field-errors.tsx";
import { EMBED_KINDS, TIMER_MODES, reminderDefaults, type EmbedKind, type TimerMode, type ToolOptions } from "./tools.ts";
import { REMINDER_REPEATS, REPEAT_WORDS, type ReminderRepeat } from "./list-data.ts";
import { LEADS, leadWords } from "./bodies/reminders/niches.ts";
import { Choice, Group, Row, Switch } from "./TrackerSettings.tsx";
export function ReminderSettings({ o, preset, setOptions }: {
    o: ToolOptions;
    preset: string;
    setOptions: (patch: Partial<ToolOptions>) => void;
}) {
    const d = reminderDefaults(preset, o);
    const leads: [
        number,
        string
    ][] = LEADS.some(([s]) => s === d.lead) ? LEADS : [...LEADS, [d.lead, leadWords(d.lead)]];
    return <div className="todo-module-rows tk-settings">
    <Group title="New reminders">
      <Choice label="Repeat" value={d.repeat} onChange={v => setOptions({ defaultRepeat: v as ReminderRepeat | 'once' })}>
        <option value="once">Once</option>
        {REMINDER_REPEATS.map(r => <option key={r} value={r}>{REPEAT_WORDS[r]}</option>)}
      </Choice>
      <Choice label="Early reminder" value={String(d.lead)} onChange={v => setOptions({ defaultLead: Number(v) })}>
        {leads.map(([s, words]) => <option key={s} value={s}>{words}</option>)}
      </Choice>
    </Group>
    
    <Group title="Details">
      <Switch label="Images" hint="Attach pictures to each reminder." on={!!o.features?.includes('images')} onChange={on => setOptions({ features: on ? [...new Set([...(o.features ?? []), 'images' as const])] : (o.features ?? []).filter(f => f !== 'images') })}/>
    </Group>
    <p className="pl-footer">Each new reminder starts with these. Say “every Friday” as you type, or change one in its details. Turning Images off keeps the pictures already attached.</p>
  </div>;
}
const MEDIA_NAME: Record<EmbedKind, string> = { image: 'Picture', youtube: 'YouTube video', url: 'Web page', pdf: 'PDF' };
const MEDIA_HINT: Record<EmbedKind, string> = {
    image: 'https://… an image address', youtube: 'A YouTube link or video ID', url: 'https://… a page address', pdf: 'https://… a PDF address',
};
export function EmbedSettings({ o, setOptions, type = true, text, setText, hasSources, check }: {
    o: ToolOptions;
    setOptions: (patch: Partial<ToolOptions>) => void;
    type?: boolean;
    text?: Record<string, string>;
    setText?: (k: string, v: string) => void;
    hasSources?: boolean;
    check?: FieldCheck;
}) {
    const media: EmbedKind = o.media ?? 'image';
    return <div className="todo-module-rows tk-settings">
    <Group title="What it shows">
      {type && <Choice label="Shows" value={media} onChange={m => setOptions({ media: m as EmbedKind })}>
        {EMBED_KINDS.map(k => <option key={k} value={k}>{MEDIA_NAME[k]}</option>)}
      </Choice>}
      {text && setText && <><Row label="Address" hint="Optional. Add more in the app.">
        <input className="pl-in" type="url" inputMode="url" aria-label="Address" maxLength={2000} value={text.src ?? ''} placeholder={MEDIA_HINT[media]} onChange={e => setText('src', e.target.value)} {...check?.field('src')}/>
      </Row>{check?.message('src', 'pl-error')}</>}
    </Group>
    {hasSources && <p className="pl-footer">What is already in the app stays. Remove anything that no longer fits.</p>}
  </div>;
}
const MODE_NAME: Record<TimerMode, string> = { countdown: 'Countdown', stopwatch: 'Stopwatch', intervals: 'Intervals', cycles: 'Focus' };
export function TimerSettings({ o, text, setOptions, setText, check }: {
    o: ToolOptions;
    text: Record<string, string>;
    setOptions: (patch: Partial<ToolOptions>) => void;
    setText: (k: string, v: string) => void;
    check?: FieldCheck;
}) {
    const mode: TimerMode = o.mode ?? 'countdown';
    const field = (label: string, k: string, hint: string) => <Fragment key={k}><Row label={label} hint={hint}>
    <input className="pl-in" type="number" inputMode="decimal" min="0" step="any" aria-label={label} value={text[k] ?? ''} onChange={e => setText(k, e.target.value)} {...check?.field(k)}/>
  </Row>{check?.message(k, 'pl-error')}</Fragment>;
    return <div className="todo-module-rows tk-settings"><Group title="Timer">
    <Choice label="Mode" value={mode} onChange={m => setOptions({ mode: m as TimerMode })}>
      {TIMER_MODES.map(m => <option key={m} value={m}>{MODE_NAME[m]}</option>)}
    </Choice>
    {mode === 'countdown' && field('Length', 'seconds', 'Minutes')}
    {mode === 'intervals' && <>{field('Work', 'work', 'Seconds')}{field('Rest', 'rest', 'Seconds')}{field('Rounds', 'rounds', 'How many times')}</>}
    {mode === 'cycles' && <>{field('Focus', 'focus', 'Minutes')}{field('Break', 'break', 'Minutes')}{field('Rounds', 'rounds', 'How many times')}</>}
  </Group></div>;
}

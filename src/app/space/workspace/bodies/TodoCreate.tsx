'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import BusyLabel from "../BusyLabel.tsx";
import TodoModules from "../TodoModules.tsx";
import Choice from "../Choice.tsx";
import { WIcon } from "../WIcon.tsx";
import { CreateIntro, CreateNameField } from "./NameCreate.tsx";
import { toolArt } from "../app-art.ts";
import { CHROME } from "../icons.ts";
import { noteCreationName } from "../tool-names.ts";
import { ToolFrame } from "./ToolFrame.tsx";
import { currentNamespace } from "../persist.ts";
import { createTool, type OnAppLimit } from "../tools-store.ts";
import { useWidget } from "../widget-context.tsx";
import { isOffline } from "../tool-alert.tsx";
import { DEFAULT_GRID, PRESETS_OF, todoViews, toolIcon, type ToolOptions, type ToolSummary } from "../tools.ts";
import { newTodoDraft, readTodoDraft, todoCreateCopy, todoCreateInput, type TodoDraft } from "../todo-create.ts";
import { useTodoPrefs } from "../todo-prefs.ts";
import { useLeaveGuard } from "./create-guard.tsx";
import { recentRefusal } from "../plan-refusal.ts";
import { clearLocalDraft, writeLocalDraft } from "../draft-store.ts";
import { useFieldErrors } from "../field-errors.tsx";
import { focusOnOpen, keepKeyboard } from "../phone-viewport.ts";
import { ButtonRow } from "./studio/Studio.tsx";
import PanelLoader from "../PanelLoader.tsx";
const VIEW_NAME = { list: 'List', board: 'Board', grid: 'Grid', calendar: 'Calendar' } as const;
function Row({ label, hint, children }: {
    label: string;
    hint?: string;
    children: ReactNode;
}) {
    return <label className="pl-row"><span className="pl-label">{label}{hint && <small>{hint}</small>}</span>{children}</label>;
}
export default function TodoCreate({ preset, onCreated: onCreatedProp, onCancel, initialName, leaveLabel, auto: autoAsked, quiet, onForm, onLimit }: {
    preset: string;
    initialName?: string;
    onCreated: (tool: ToolSummary) => void;
    onCancel: () => void;
    leaveLabel?: string;
    auto?: boolean;
    quiet?: boolean;
    onForm?: () => void;
    onLimit?: OnAppLimit;
}) {
    const widget = useWidget()!;
    const key = `${currentNamespace()}todo_create_${widget.id}`;
    const { layout } = useTodoPrefs();
    const cached = () => {
        try {
            const durable = localStorage.getItem(key);
            if (durable !== null)
                return durable;
            const legacy = sessionStorage.getItem(key);
            if (legacy !== null && writeLocalDraft(key, JSON.parse(legacy)))
                sessionStorage.removeItem(key);
            return legacy;
        }
        catch {
            try {
                return sessionStorage.getItem(key);
            }
            catch {
                return null;
            }
        }
    };
    const [draft, setDraft] = useState(() => {
        if (autoAsked)
            return { ...newTodoDraft(preset, layout), name: initialName ?? '' };
        const raw = cached(), restored = readTodoDraft(raw, preset, layout);
        if (raw === null && initialName !== undefined)
            restored.name = initialName;
        return restored;
    });
    const [touched, setTouched] = useState(() => cached() !== null);
    const [seenLayout, setSeenLayout] = useState(layout);
    if (seenLayout !== layout) {
        setSeenLayout(layout);
        if (!touched)
            setDraft(d => ({ ...newTodoDraft(d.preset, layout), name: d.name }));
    }
    const [draftKey, setDraftKey] = useState(key);
    if (draftKey !== key) {
        const raw = cached();
        setDraftKey(key);
        setDraft(readTodoDraft(raw, preset, layout));
        setTouched(raw !== null);
        setSeenLayout(layout);
    }
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const finished = useRef(false);
    const onCreated = (tool: ToolSummary) => { finished.current = true; onCreatedProp(tool); };
    const wipValue = Number(draft.wip);
    const check = useFieldErrors({
        name: initialName === undefined && !draft.name.trim() && 'Enter a name.',
        wip: draft.options.listView === 'board' && !!draft.wip.trim() && !(Number.isInteger(wipValue) && wipValue >= 0 && wipValue <= 99) && 'Enter a whole number from 0 to 99, or leave it blank.',
    });
    const lock = useRef(false), nameId = useId(), name = useRef<HTMLInputElement>(null);
    useEffect(() => { focusOnOpen(name.current); }, []);
    const change = (next: TodoDraft) => {
        writeLocalDraft(key, next);
        setDraft(next);
        setTouched(true);
    };
    const setOptions = (patch: Partial<ToolOptions>) => change({ ...draft, options: { ...draft.options, ...patch } });
    const discard = (expected = draft) => {
        clearLocalDraft(key, expected);
        try {
            if (sessionStorage.getItem(key) === JSON.stringify(expected))
                sessionStorage.removeItem(key);
        }
        catch { }
    };
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (lock.current || !widget.canEdit || widget.foreign || check.stop())
            return;
        const input = todoCreateInput({ ...draft, name: draft.name.trim() || initialName || '' });
        if (!input)
            return;
        const submitted = draft;
        lock.current = true;
        setBusy(true);
        setError('');
        let limited = false;
        const tool = await createTool(input, limit => (limited = onLimit?.(limit) === true));
        lock.current = false;
        setBusy(false);
        if (limited) {
            finished.current = true;
            return;
        }
        if (!tool) {
            setError(recentRefusal() || (isOffline() ? 'Offline. Your list wasn’t created. Your settings are kept — try again when you’re back online.' : 'Could not create your list. Your settings are kept — please try again.'));
            return;
        }
        discard(submitted);
        onCreated(tool);
    };
    const [auto, setAuto] = useState(!!autoAsked);
    const autoStarted = useRef(false), mounted = useRef(true);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    useEffect(() => {
        if (!auto || autoStarted.current)
            return;
        autoStarted.current = true;
        if (!widget.canEdit || widget.foreign || !todoCreateInput({ ...draft, name: draft.name.trim() || initialName || '' })) {
            setAuto(false);
            return;
        }
        void submit({ preventDefault() { } } as React.FormEvent).finally(() => {
            if (mounted.current && !finished.current)
                setAuto(false);
        });
    }, []);
    const features = draft.options.features ?? [], view = draft.options.listView ?? 'list';
    const copy = todoCreateCopy(draft.preset);
    const art = toolArt('todo', draft.preset);
    useEffect(() => {
        if (!(quiet && auto))
            return noteCreationName(widget.id, copy.title);
    }, [widget.id, copy.title, quiet, auto]);
    useLayoutEffect(() => {
        if (!auto)
            onForm?.();
    }, [auto, onForm]);
    const enabled = features.length ? `${features.length} module${features.length === 1 ? '' : 's'} enabled` : 'Simple checklist';
    const dirty = draft.name.trim() !== (initialName ?? '') || JSON.stringify({ ...draft, name: '' }) !== JSON.stringify(newTodoDraft(preset, layout));
    const guard = useLeaveGuard(dirty, () => { discard(); onCancel(); }, `this new ${copy.heading.replace(/^Create (?:a|an) /i, '')}`);
    if (auto)
        return quiet ? null : <ToolFrame kind="todo" toolId={null} title={initialName ?? copy.title}><PanelLoader name={initialName} delay/></ToolFrame>;
    return <ToolFrame kind="todo" toolId={null} title={copy.title} onBack={guard.request} backLabel={leaveLabel ?? "saved apps"}><form className="todo-create" noValidate onSubmit={submit} aria-label={copy.heading} aria-busy={busy} onKeyDown={e => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                if (!busy)
                    guard.request();
            }
        }}>
    <div className="todo-create-scroll"><div className="todo-create-body">
      <CreateIntro art={art} icon={toolIcon('todo', draft.options)} heading={initialName !== undefined ? `New ${initialName}` : copy.heading} description={copy.description}/>
      <fieldset disabled={busy} className="todo-create-fields">
        <CreateNameField id={nameId} label={initialName !== undefined ? "Name" : "List name"} input={{ required: initialName === undefined, maxLength: 60, value: draft.name, placeholder: copy.placeholder,
            onFocus: initialName !== undefined ? e => e.currentTarget.select() : undefined,
            onChange: e => change({ ...draft, name: e.target.value }), ...check.field('name', { ref: name }) }}>{check.message('name')}</CreateNameField>
        <details className="todo-create-customise">
          <summary><WIcon d={CHROME.sliders}/><span><strong>Customize</strong><small>{VIEW_NAME[view]} layout · {enabled}</small></span><WIcon d={CHROME.forward} className="todo-create-chevron"/></summary>
          <div className="todo-create-options">
            <section className="todo-module-group"><h4 className="pl-h">Layout</h4><div className="pl-group">
              <Choice label="Template" value={draft.preset} onChange={id => change({ ...newTodoDraft(id, layout), name: draft.name })}>
                <option value="">None</option>{PRESETS_OF.todo.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Choice>
              <Choice label="Layout" value={view} onChange={v => setOptions({ listView: v as typeof view })}>
                {todoViews(view).map(v => <option key={v} value={v}>{VIEW_NAME[v]}</option>)}
              </Choice>
              {(view === 'board' || features.includes('sections')) && <Row label="Sections" hint="Comma-separated, up to 6."><input className="pl-in" aria-label="Sections" value={draft.sections} maxLength={500} onChange={e => change({ ...draft, sections: e.target.value })}/></Row>}
              {view === 'board' && <><Row label="Cards per column" hint="Blank or 0 for no limit."><input className="pl-in" type="number" aria-label="Cards per column" min="0" max="99" step="1" value={draft.wip} placeholder="No limit" onChange={e => change({ ...draft, wip: e.target.value })} {...check.field('wip')}/></Row>{check.message('wip', 'pl-error')}</>}
              {view === 'grid' && <>
                <Choice label="Grid rows" value={draft.options.grid?.rows ?? 'week'} onChange={rows => setOptions({ grid: { rows: rows as 'day' | 'week', cols: draft.options.grid?.cols ?? DEFAULT_GRID.cols } })}><option value="week">The week</option><option value="day">One day</option></Choice>
                <Row label="Slots" hint="Comma-separated, up to 8."><input className="pl-in" aria-label="Slots" value={draft.slots} maxLength={500} onChange={e => change({ ...draft, slots: e.target.value })}/></Row>
              </>}
            </div></section>
            <TodoModules variant="rows" features={features} onChange={next => setOptions({ features: next })} extras={{ 'Dates & repeat': features.includes('routine') && <Choice label="Default repeat" hint="Change each task’s schedule in its details." value={draft.options.reset ?? 'daily'} onChange={reset => setOptions({ reset: reset as 'daily' | 'weekly' })}><option value="daily">Every day</option><option value="weekly">Every week</option></Choice> }}/>
          </div>
        </details>
      </fieldset>
      {error && <p className="todo-create-error" role="alert">{error}</p>}
    </div></div>
    {guard.bar ?? <ButtonRow align="end" key="actions" className="todo-create-actions"><button type="button" className="tf-no" disabled={busy} onClick={guard.request}>Cancel</button><button className="tf-go" disabled={busy} {...keepKeyboard}><WIcon d={CHROME.plus}/><BusyLabel busy={busy} label="Create list" busyLabel="Creating…" align="start"/></button></ButtonRow>}
  </form></ToolFrame>;
}

'use client';
import { lowerLabel, makerRecord } from "../tools.ts";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import BusyLabel from "../BusyLabel.tsx";
import { WIcon } from "../WIcon.tsx";
import NameCreate, { CreateIntro, CreateNameField } from "./NameCreate.tsx";
import { toolArt } from "../app-art.ts";
import { CHROME } from "../icons.ts";
import { noteCreationName } from "../tool-names.ts";
import { ToolFrame } from "./ToolFrame.tsx";
import { currentNamespace } from "../persist.ts";
import { clearLocalDraft, writeLocalDraft } from "../draft-store.ts";
import { createTool, type OnAppLimit } from "../tools-store.ts";
import { useWidget } from "../widget-context.tsx";
import { isOffline } from "../tool-alert.tsx";
import { CUSTOM_PRESET, KIND_LABEL, cleanOptions, WORKOUT_MODULES, WORKOUT_UNITS, isDocKind, logValueName, logValueOf, noteModules, reminderDefaults, toolIcon, toolWhat, type DocBackground, type DocStarter, type LogView, type NoteView, type Preset, type ToolKind, type ToolOptions, type ToolSummary } from "../tools.ts";
import { STARTERS, starter } from "../canvas/templates.ts";
import { cleanContent } from "../widget-content.ts";
import { primeDocContent } from "../use-widget-content.ts";
import { appOptions, createCopy, createInput, createProblems, isNamedKind, isUserTemplate, namedPatch, newToolDraft, readToolDraft, templatesOf, userTemplateDraft, type ToolDraft } from "../tool-create.ts";
import { EmbedSettings, ReminderSettings, TimerSettings } from "../KindSettings.tsx";
import { NoteSetup } from "./notes/Setup.tsx";
import { isNoteSort, type NoteSort } from "./notes/format.ts";
import { REPEAT_WORDS } from "../list-data.ts";
import { leadWords } from "./reminders/niches.ts";
import { useLeaveGuard } from "./create-guard.tsx";
import { libraryOf, libraryPayload, saveLibrary, subscribeLibrary } from "../planner-library-store.ts";
import { LIBRARY_NAME_MAX, captureTemplate, cleanPayload, libraryKind, localIso, addIsoDays, mondayOn, needsStart, seedTemplate, templateOptions, type TemplatePayload, type LibraryEntry } from "../planner-library.ts";
import { DatePicker } from "../DatePicker.tsx";
import { useToolPrefs } from "../tool-prefs.ts";
import TrackerSettings, { Choice, Group, LOG_VIEW_NAME, Row, Switch } from "../TrackerSettings.tsx";
import { WORKOUT_TEMPLATES, seedRequest } from "../workout-templates.ts";
import { act } from "./tools-api.ts";
import PlannerSettings from "../PlannerSettings.tsx";
import { LOOK_NAMES, plannerLook } from "../planner-format.ts";
import { fmtValue, localCurrency } from "../tracker-format.ts";
import { recentRefusal } from "../plan-refusal.ts";
import { useFieldErrors, type FieldCheck } from "../field-errors.tsx";
import { focusOnOpen, keepKeyboard } from "../phone-viewport.ts";
import { ButtonRow } from "./studio/Studio.tsx";
import PanelLoader from "../PanelLoader.tsx";
type Kind = Exclude<ToolKind, 'todo'>;
export function AppInstance({ auto, ...props }: {
    kind: ToolKind;
    preset: string;
    initialName?: string;
    leaveLabel?: string;
    onCreated: (tool: ToolSummary) => void;
    onCancel: () => void;
    auto?: boolean;
    quiet?: boolean;
    onForm?: () => void;
    onLimit?: OnAppLimit;
}) {
    const [chosen, setChosen] = useState<string | null>(auto && props.initialName !== undefined ? props.initialName : null);
    const naming = props.initialName !== undefined && chosen === null, { onForm } = props;
    useLayoutEffect(() => {
        if (naming)
            onForm?.();
    }, [naming, onForm]);
    if (naming)
        return <NameCreate name={props.initialName!} art={toolArt(props.kind)} backLabel={props.leaveLabel} onCancel={props.onCancel} onCreate={name => setChosen(name)}/>;
    return <CreateAppInstance {...props} chosenName={chosen ?? undefined}/>;
}
function CreateAppInstance({ kind, preset, onCreated, onCancel, chosenName, leaveLabel, quiet, onForm, onLimit }: {
    kind: ToolKind;
    preset: string;
    chosenName?: string;
    leaveLabel?: string;
    onCreated: (tool: ToolSummary) => void;
    onCancel: () => void;
    quiet?: boolean;
    onForm?: () => void;
    onLimit?: OnAppLimit;
}) {
    const widget = useWidget(), lock = useRef(false), active = useRef(true);
    const made = useRef<{
        key: string;
        tool: ToolSummary;
    } | null>(null);
    const [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
    const silent = !!quiet && !error;
    useLayoutEffect(() => {
        if (!silent)
            onForm?.();
    }, [silent, onForm]);
    const callbacks = useRef({ onCreated });
    callbacks.current = { onCreated };
    useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
    useEffect(() => {
        if (lock.current || !widget?.canEdit || widget.foreign)
            return;
        lock.current = true;
        setError('');
        const owner = currentNamespace(), key = `${owner}app-instance:${widget.id}:${preset}`;
        const current = () => active.current && owner === currentNamespace();
        void (async () => {
            try {
                const response = await fetch(`/api/tools/templates?id=${encodeURIComponent(preset)}`, { cache: 'no-store' });
                const data = await response.json() as {
                    entry?: LibraryEntry & {
                        payload: unknown;
                    };
                };
                const entry = data.entry;
                if (!response.ok || !entry || entry.type !== 'template' || libraryKind(entry) !== kind)
                    throw Error('This template is no longer available.');
                const payload = cleanPayload('template', entry.payload, kind) as TemplatePayload | null;
                if (!payload || !current()) {
                    if (!payload)
                        throw Error('This template could not be opened.');
                    return;
                }
                const today = localIso(Date.now() / 1000);
                const start = (payload.options.listView ?? 'grid') === 'grid' && (payload.options.grid?.rows ?? 'week') === 'week' && !payload.span ? mondayOn(today) : today;
                const options = kind === 'planner' ? templateOptions(payload, start, preset) : cleanOptions(kind, { ...payload.options, madeFrom: preset });
                let tool = made.current?.key === key ? made.current.tool : null;
                if (!tool)
                    try {
                        const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as ToolSummary | null;
                        if (stored && stored.kind === kind && /^t_[a-z0-9]{1,40}$/.test(stored.id))
                            tool = stored;
                    }
                    catch { }
                if (!tool) {
                    let limited = false;
                    tool = await createTool({ kind, preset: CUSTOM_PRESET, name: chosenName ?? entry.name, options }, limit => (limited = onLimit?.(limit) === true));
                    if (limited)
                        return;
                    if (!tool)
                        throw Error(recentRefusal() || 'Could not create this app. Try again.');
                    writeLocalDraft(key, tool);
                }
                made.current = { key, tool };
                if (!current())
                    return;
                const seed = kind === 'planner' ? seedTemplate(payload, start) : null;
                if (seed && !await act({ do: 'add', tool: 'planner', in: tool.id, data: seed }))
                    throw Error('The app was saved, but its planned lines could not be added. Try again.');
                if (!current())
                    return;
                clearLocalDraft(key, tool);
                callbacks.current.onCreated(tool);
            }
            catch (e) {
                if (current())
                    setError(e instanceof Error ? e.message : 'Could not open this template. Try again.');
            }
            finally {
                lock.current = false;
            }
        })();
    }, [kind, preset, widget?.id, widget?.canEdit, widget?.foreign, attempt, chosenName]);
    if (silent)
        return null;
    return <ToolFrame kind={kind} toolId={null} title="Add app" onBack={onCancel} backLabel={leaveLabel ?? "Templates"}>
    <div className="todo-create-body" role="status">{error ? <><p role="alert">{error}</p><button type="button" className="tf-go" {...keepKeyboard} onClick={() => setAttempt(n => n + 1)}>Try again</button></> : 'Creating your app…'}</div>
  </ToolFrame>;
}
const CREATE_WORD: Record<Kind, string> = { tracker: 'tracker', planner: 'planner', workout: 'workout', reminder: 'list', note: 'notes', timer: 'timer', embed: 'media app',
    flowchart: 'flowchart', drawing: 'drawing', ebook: 'ebook', youtube: 'video', image: 'image app', text: 'text',
    ...makerRecord(m => lowerLabel(m.label)) };
async function primeNewCanvas(tool: ToolSummary) {
    if (tool.kind !== 'flowchart' && tool.kind !== 'drawing')
        return;
    try {
        const options = cleanOptions(tool.kind, (tool.options ?? {}) as Record<string, unknown>);
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(['tool', tool.id])));
        const id = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
        const elements = tool.kind === 'flowchart' && options.canvasStart ? starter(options.canvasStart, { x: 0, y: 0 }) : [];
        const value = cleanContent(tool.kind, { canvas: { version: 2, id, title: tool.name ?? KIND_LABEL[tool.kind], bg: options.canvasBg ?? (tool.kind === 'flowchart' ? 'dots' : 'none'), elements } });
        if (value)
            primeDocContent(currentNamespace(), tool.id, value, tool.kind);
    }
    catch { }
}
const BACKGROUND_NAME: Record<DocBackground, string> = { none: 'Blank', dots: 'Dots', lines: 'Lines', grid: 'Grid' };
function TemplateOptions({ list }: {
    list: Preset[];
}) {
    const groups = [...new Set(list.map(p => p.group ?? ''))];
    if (groups.length < 2)
        return <>{list.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</>;
    return <>{groups.map(g => <optgroup key={g} label={g || 'More'}>{list.filter(p => (p.group ?? '') === g).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}</>;
}
export default function ToolCreate({ kind, preset, onCreated: onCreatedProp, onCancel, saveAsApp, initialName, leaveLabel, onBusyChange, appTemplates, onAppTemplate, auto: autoAsked, quiet, onForm, onLimit }: {
    kind: Kind;
    preset: string;
    onCreated: (tool: ToolSummary) => void;
    onCancel: () => void;
    auto?: boolean;
    quiet?: boolean;
    onForm?: () => void;
    onLimit?: OnAppLimit;
    saveAsApp?: (entry: LibraryEntry) => void;
    initialName?: string;
    leaveLabel?: string;
    onBusyChange?: (busy: boolean) => void;
    appTemplates?: {
        value: string;
        kind: ToolKind;
        preset: Preset;
    }[];
    onAppTemplate?: (kind: ToolKind, preset: string, name: string) => void;
}) {
    const widget = useWidget();
    const key = `${currentNamespace()}${kind}_${saveAsApp ? `app_${preset}` : 'create'}_${widget?.id ?? 'picker'}`;
    const currency = localCurrency();
    const prefs = useToolPrefs();
    const [draft, setDraft] = useState<ToolDraft>(() => {
        if (autoAsked && !saveAsApp) {
            const fresh = newToolDraft(kind, preset, currency, prefs);
            fresh.name = initialName ?? KIND_LABEL[kind];
            return fresh;
        }
        try {
            const durable = localStorage.getItem(key), legacy = sessionStorage.getItem(key);
            const restored = readToolDraft(durable ?? legacy, kind, preset, currency, prefs);
            if (!durable && !legacy && (saveAsApp || initialName !== undefined))
                restored.name = initialName ?? KIND_LABEL[kind];
            if (durable === null && legacy !== null && writeLocalDraft(key, restored))
                sessionStorage.removeItem(key);
            return restored;
        }
        catch {
            const fresh = newToolDraft(kind, preset, currency, prefs);
            if (saveAsApp || initialName !== undefined)
                fresh.name = initialName ?? KIND_LABEL[kind];
            return fresh;
        }
    });
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const finished = useRef(false);
    const onCreated = (tool: ToolSummary) => { finished.current = true; onCreatedProp(tool); };
    useEffect(() => { onBusyChange?.(busy); return () => onBusyChange?.(false); }, [busy, onBusyChange]);
    const namedDraft = { ...draft, name: draft.name.trim() || (!saveAsApp ? initialName : '') || '' };
    const check = useFieldErrors(createProblems(namedDraft));
    const [opened, setOpened] = useState(() => JSON.stringify({ ...draft, name: '' }));
    const lock = useRef(false), nameId = useId(), name = useRef<HTMLInputElement>(null);
    useEffect(() => { focusOnOpen(name.current); }, []);
    const change = (next: ToolDraft) => {
        writeLocalDraft(key, next);
        setDraft(next);
    };
    const setOptions = (patch: Partial<ToolOptions>) => change({ ...draft, options: { ...draft.options, ...patch } });
    const setText = (k: string, v: string) => change({ ...draft, text: { ...draft.text, [k]: v } });
    const discard = () => {
        clearLocalDraft(key, draft);
        try {
            sessionStorage.removeItem(key);
        }
        catch { }
    };
    const [mine, setMine] = useState<LibraryEntry[]>([]);
    useEffect(() => kind === 'planner' ? subscribeLibrary(s => setMine(libraryOf(s, 'template').filter(e => libraryKind(e) === 'planner'))) : undefined, [kind]);
    const [payload, setPayload] = useState<TemplatePayload | null>(null);
    const [tplState, setTplState] = useState<'none' | 'loading' | 'ready' | 'gone'>('none');
    const userTpl = isUserTemplate(kind, draft.preset);
    useEffect(() => {
        if (!userTpl)
            return;
        let live = true;
        void (async () => {
            setTplState('loading');
            const p = await libraryPayload(draft.preset) as TemplatePayload | null;
            if (!live)
                return;
            if (!p || !p.options) {
                setTplState('gone');
                return;
            }
            setPayload(p);
            setTplState('ready');
            if (draft.text.tpl !== 'loaded') {
                const today = new Date(), iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                const weekly = (p.options.listView ?? 'grid') === 'grid' && (p.options.grid?.rows ?? 'week') === 'week' && !p.span;
                setDraft(d => {
                    const next = { ...userTemplateDraft(d.preset, d.name, templateOptions(p, null, d.preset), weekly ? mondayOn(iso) : iso), name: d.name };
                    writeLocalDraft(key, next);
                    return next;
                });
                setOpened(JSON.stringify({ ...userTemplateDraft(draft.preset, '', templateOptions(p, null, draft.preset), weekly ? mondayOn(iso) : iso), name: '' }));
            }
        })();
        return () => { live = false; };
    }, [draft.preset, userTpl]);
    const startOn = userTpl && payload && needsStart(payload) ? draft.text.start || null : null;
    const copy = createCopy(kind, draft.preset);
    const affirmation = kind === "note" && (draft.preset === "affirmations" || draft.preset === "local_4e904c2bdd61");
    const catalogPreset = (kind === "note" && ["checklists", "bookmarks", "quotes"].includes(draft.preset))
        || (kind === "timer" && ["reading", "study"].includes(draft.preset));
    const createdNoun = affirmation ? "affirmation library" : CREATE_WORD[kind];
    const [made, setMade] = useState<ToolSummary | null>(null);
    const seed = async (tool: ToolSummary) => {
        if (catalogPreset)
            return true;
        if (isNamedKind(kind)) {
            const patch = namedPatch(draft);
            return !Object.keys(patch).length || !!(await act({ do: 'update', tool: kind, in: tool.id, data: { options: patch } }));
        }
        if (kind === 'planner') {
            const body = userTpl && payload ? seedTemplate(payload, draft.text.start || null) : null;
            return !body || !!(await act({ do: 'add', tool: 'planner', in: tool.id, data: body }));
        }
        if (kind !== 'workout' || draft.text.seed === 'off')
            return true;
        const body = seedRequest(draft.preset, createInput(draft)?.options?.sections ?? []);
        return !body || !!(await act({ do: 'add', tool: 'workout', in: tool.id, data: body }));
    };
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (lock.current)
            return;
        if (saveAsApp) {
            if (check.stop())
                return;
            const options = appOptions(draft);
            if (!options)
                return;
            lock.current = true;
            setBusy(true);
            setError('');
            const payload = kind === 'planner' ? captureTemplate(options, [], { lines: false, people: false }) : { v: 1, options };
            const result = await saveLibrary('template', draft.name, payload, '', kind);
            lock.current = false;
            setBusy(false);
            if (!result.ok) {
                setError(result.message);
                return;
            }
            discard();
            saveAsApp(result.entry);
            return;
        }
        if (!widget?.canEdit || widget.foreign)
            return;
        if (made) {
            lock.current = true;
            setBusy(true);
            setError('');
            const ok = await seed(made);
            lock.current = false;
            setBusy(false);
            if (!ok) {
                setError(kind === 'planner' ? 'The lines still could not be added. Open the planner and add them, or try again.' : kind === 'workout' ? 'The exercises still could not be added. Open the program and add them, or try again.' : 'The settings still could not be saved. Open it and change them in Tool options, or try again.');
                return;
            }
            discard();
            onCreated(made);
            return;
        }
        if (check.stop())
            return;
        const input = createInput(catalogPreset ? { ...namedDraft, preset: CUSTOM_PRESET } : namedDraft);
        if (!input)
            return;
        if (catalogPreset)
            input.options = { ...input.options, basedOn: draft.preset };
        if (userTpl && tplState !== 'ready') {
            setError(tplState === 'gone' ? 'That template no longer exists. Choose another.' : 'Your template is still loading.');
            return;
        }
        if (userTpl && payload?.span && draft.text.start)
            input.options = { ...input.options, range: { start: draft.text.start, end: addIsoDays(draft.text.start, payload.span - 1) } };
        lock.current = true;
        setBusy(true);
        setError('');
        let limited = false;
        const tool = await createTool(input, limit => (limited = onLimit?.(limit) === true));
        if (limited) {
            lock.current = false;
            setBusy(false);
            finished.current = true;
            return;
        }
        if (tool)
            await primeNewCanvas(tool);
        if (!tool) {
            lock.current = false;
            setBusy(false);
            setError(recentRefusal() || (isOffline() ? `Offline. Your ${createdNoun} wasn’t created. Your settings are kept — try again when you’re back online.` : `Could not create your ${createdNoun}. Your settings are kept — please try again.`));
            return;
        }
        const ok = await seed(tool);
        lock.current = false;
        setBusy(false);
        if (!ok) {
            setMade(tool);
            setError(kind === 'planner' ? 'Your planner was made, but its lines could not be added. Try again, or open it without them.' : kind === 'workout' ? 'Your program was made, but its exercises could not be added. Try again, or open it without them.' : 'It was made, but its settings could not be saved. Try again, or open it without them.');
            return;
        }
        discard();
        onCreated(tool);
    };
    const [auto, setAuto] = useState(!!autoAsked && !saveAsApp);
    const autoStarted = useRef(false), mounted = useRef(true);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    useEffect(() => {
        if (widget && !saveAsApp && !(quiet && auto))
            return noteCreationName(widget.id, copy.title);
    }, [widget?.id, copy.title, saveAsApp, quiet, auto]);
    useLayoutEffect(() => {
        if (!auto)
            onForm?.();
    }, [auto, onForm]);
    useEffect(() => {
        if (!auto || autoStarted.current)
            return;
        autoStarted.current = true;
        if (!widget?.canEdit || widget.foreign || Object.values(createProblems(namedDraft)).some(Boolean)) {
            setAuto(false);
            return;
        }
        void submit({ preventDefault() { } } as React.FormEvent).finally(() => {
            if (mounted.current && !finished.current)
                setAuto(false);
        });
    }, []);
    const summary = customiseSummary(draft);
    const art = toolArt(kind, draft.preset);
    const guard = useLeaveGuard(!made && (draft.name.trim() !== (saveAsApp ? initialName ?? KIND_LABEL[kind] : initialName ?? '') || JSON.stringify({ ...draft, name: '' }) !== opened), () => { discard(); onCancel(); }, saveAsApp ? 'template' : `this new ${copy.heading.replace(/^Create (?:a|an) /i, '')}`);
    const form = <form id={saveAsApp ? "tool-create-form" : undefined} className="todo-create" noValidate onSubmit={submit} aria-label={saveAsApp ? "Create template" : copy.heading} aria-busy={busy} onKeyDown={e => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                if (!busy && !made)
                    guard.request();
            }
        }}>
    <div className="todo-create-scroll"><div className="todo-create-body">
      <CreateIntro art={art} icon={toolIcon(kind, draft.options, draft.preset)} heading={saveAsApp ? "Create template" : initialName !== undefined ? `New ${initialName}` : copy.heading} description={saveAsApp ? "Make your own version of an app, then add it from Templates." : copy.description}/>
      <fieldset disabled={busy} className="todo-create-fields">
        <CreateNameField id={nameId} label={saveAsApp ? "Template name" : "Name"} input={{ required: !!saveAsApp || initialName === undefined, maxLength: LIBRARY_NAME_MAX,
            value: draft.name, placeholder: copy.placeholder, onFocus: initialName !== undefined ? e => e.currentTarget.select() : undefined,
            onChange: e => change({ ...draft, name: e.target.value }), ...check.field('name', { ref: name }) }}>{check.message('name')}</CreateNameField>
        {startOn !== null && <div className="pl-group todo-create-start"><div className="pl-row"><span className="pl-label">Starts on<small>Dated lines are placed from this day.</small></span>
          <DatePicker value={draft.text.start ?? ''} onChange={v => setText('start', v)} label="Starts on" placeholder="Choose a day" className="pn-timepick"/></div></div>}
        
        {(!affirmation || saveAsApp) && (!isDocKind(kind) || kind === 'flowchart' || kind === 'drawing') && <details className="todo-create-customise" open={saveAsApp ? true : undefined}>
          <summary><WIcon d={CHROME.sliders}/><span><strong>Customize</strong><small>{summary}</small></span><WIcon d={CHROME.forward} className="todo-create-chevron"/></summary>
          <div className="todo-create-options">
            {isDocKind(kind) ? <DocFields draft={draft} setOptions={setOptions}/> : <><Group title="Template">
              <Choice label={saveAsApp ? "Start from template" : "Start from"} hint={userTpl ? mine.find(t => t.id === draft.preset)?.description || 'Your template.' : draft.preset === CUSTOM_PRESET ? 'No template. Start plain and set it up here.' : templatesOf(kind).find(p => p.id === draft.preset)?.description} value={appTemplates && kind === 'workout' ? `workout:${draft.preset}` : draft.preset} onChange={id => {
                    const selected = appTemplates?.find(t => t.value === id);
                    if (selected && selected.kind !== kind && onAppTemplate) {
                        onAppTemplate(selected.kind, selected.preset.id, draft.name);
                        return;
                    }
                    change({ ...newToolDraft(kind, selected?.preset.id ?? id, currency, prefs), name: draft.name });
                }}>
                
                {kind !== 'workout' && <option value={CUSTOM_PRESET}>None</option>}
                {mine.length > 0 && <optgroup label="Templates">{mine.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
                {userTpl && !mine.some(t => t.id === draft.preset) && <option value={draft.preset}>{copy.name}</option>}
                {appTemplates ? appTemplates.map(t => <option key={t.value} value={t.value}>{t.preset.name}</option>) : <TemplateOptions list={templatesOf(kind)}/>}</Choice>
              {userTpl && tplState === 'loading' && <p className="pl-footer">Loading your template…</p>}
              {userTpl && tplState === 'gone' && <p className="pl-footer" role="alert">That template no longer exists. Choose another.</p>}
            </Group>
            {kind === 'tracker' ? <TrackerFields draft={draft} setOptions={setOptions} setText={setText} check={check}/>
                    : kind === 'planner' ? <PlannerFields draft={draft} setOptions={setOptions} setText={setText}/>
                        : kind === 'workout' ? <WorkoutFields draft={draft} setOptions={setOptions} setText={setText} check={check}/>
                            : kind === 'reminder' ? <ReminderSettings o={draft.options} preset={draft.preset} setOptions={setOptions}/>
                                : kind === 'note' ? <NoteFields draft={draft} setOptions={setOptions} sortPref={prefs.note.sort}/>
                                    : kind === 'timer' ? <TimerSettings o={draft.options} text={draft.text} setOptions={setOptions} setText={setText} check={check}/>
                                        : <EmbedSettings o={draft.options} setOptions={setOptions} type={draft.preset === CUSTOM_PRESET} text={draft.text} setText={setText} check={check}/>}</>}
          </div>
        </details>}
      </fieldset>
      {error && <p className="todo-create-error" role="alert">{error}</p>}
    </div></div>
    {guard.bar ?? <ButtonRow align="end" key="actions" className="todo-create-actions">{made
                ? <><button type="button" className="tf-no" disabled={busy} onClick={() => { discard(); onCreated(made); }}>Open without them</button><button className="tf-go" disabled={busy}><BusyLabel busy={busy} label="Try again" busyLabel="Adding…"/></button></>
                : <><button type="button" className="tf-no" disabled={busy} onClick={guard.request}>Cancel</button><button className="tf-go" disabled={busy} {...keepKeyboard}><WIcon d={CHROME.plus}/>{busy ? saveAsApp ? 'Saving…' : 'Creating…' : saveAsApp ? 'Save to Templates' : `Create ${createdNoun}`}</button></>}</ButtonRow>}
  </form>;
    if (auto)
        return quiet ? null : <ToolFrame kind={kind} toolId={null} title={initialName ?? copy.title} hideParent={affirmation}><PanelLoader name={initialName} delay/></ToolFrame>;
    return saveAsApp ? form : <ToolFrame kind={kind} toolId={null} title={copy.title} hideParent={affirmation} onBack={made ? undefined : guard.request} backLabel={leaveLabel ?? "saved apps"}>{form}</ToolFrame>;
}
function customiseSummary(d: ToolDraft): string {
    const o = d.options, t = d.text;
    if (d.kind === 'flowchart')
        return [STARTERS.find(s => s.id === o.canvasStart)?.name ?? 'Blank', (o.canvasBg ?? 'dots') === 'none' ? 'no dot grid' : 'dot grid'].join(' · ');
    if (d.kind === 'drawing')
        return `${BACKGROUND_NAME[o.canvasBg ?? 'none']} background`;
    if (d.kind === 'reminder') {
        const r = reminderDefaults(d.preset, o);
        return `${r.repeat === 'once' ? 'Once' : REPEAT_WORDS[r.repeat]} · ${r.lead ? leadWords(r.lead) : 'no early reminder'}`;
    }
    if (d.kind === 'note')
        return [toolWhat('note', CUSTOM_PRESET, o), noteModules(o).has('audio') ? 'audio notes' : null].filter(Boolean).join(' · ');
    if (d.kind === 'timer') {
        const m = o.mode ?? 'countdown';
        return m === 'stopwatch' ? 'Stopwatch' : m === 'intervals' ? `${t.work}s on, ${t.rest}s off × ${t.rounds}`
            : m === 'cycles' ? `${t.focus} min focus, ${t.break} min break × ${t.rounds}` : `Countdown · ${t.seconds} min`;
    }
    if (d.kind === 'embed')
        return [toolWhat('embed', CUSTOM_PRESET, o), t.src?.trim() ? 'address added' : null].filter(Boolean).join(' · ');
    if (d.kind === 'tracker') {
        const v = logValueOf(o.value), shown = { ...o, unit: d.text.unit || v.unit };
        const goal = o.goal && Number(d.text.goal) > 0 ? `${o.goal.kind === 'max' ? 'limit' : 'goal'} ${fmtValue(Number(d.text.goal), shown)}` : null;
        return [logValueName(o.value, d.text.unit), goal, LOG_VIEW_NAME[(o.view as LogView) ?? 'bars']].filter(Boolean).join(' · ');
    }
    if (d.kind === 'planner') {
        const range = o.period === 'range' && o.range ? [o.range.start, o.range.end].map(v => new Date(`${v}T12:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short' })).join(' – ') : null;
        return [LOOK_NAMES[plannerLook(o)], range ?? (o.listView === 'grid' ? (o.grid?.rows === 'day' ? 'one day' : 'the week') : null)].filter(Boolean).join(' · ');
    }
    if (o.layout === 'weekly')
        return `${o.unit ?? 'kg'} · ${o.autoReset === false ? 'keeps progress' : 'fresh each week'}`;
    return `${o.unit ?? 'kg'} · ${d.text.rest || '90'}s rest`;
}
type FieldProps = {
    draft: ToolDraft;
    setOptions: (p: Partial<ToolOptions>) => void;
    setText: (k: string, v: string) => void;
    check?: FieldCheck;
};
function DocFields({ draft, setOptions }: Pick<FieldProps, 'draft' | 'setOptions'>) {
    const o = draft.options;
    if (draft.kind === 'flowchart')
        return <Group title="Flowchart">
    <Choice label="Start from" hint={o.canvasStart ? 'Shapes to edit, already joined up.' : 'An empty canvas.'} value={o.canvasStart ?? ''} onChange={v => setOptions({ canvasStart: (v || undefined) as DocStarter | undefined })}>
      <option value="">Blank</option>{STARTERS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Choice>
    <Switch label="Dot grid" on={(o.canvasBg ?? 'dots') !== 'none'} onChange={on => setOptions({ canvasBg: on ? 'dots' : 'none' })}/>
  </Group>;
    return <Group title="Drawing">
    <Choice label="Background" value={o.canvasBg ?? 'none'} onChange={v => setOptions({ canvasBg: v as DocBackground })}>
      {(Object.keys(BACKGROUND_NAME) as DocBackground[]).map(b => <option key={b} value={b}>{BACKGROUND_NAME[b]}</option>)}</Choice>
  </Group>;
}
function NoteFields({ draft, setOptions, sortPref }: Pick<FieldProps, 'draft' | 'setOptions'> & {
    sortPref: NoteSort;
}) {
    const o = draft.options, view = (o.view as NoteView) ?? 'sticky', template = o.template ?? [];
    return <NoteSetup key={`${draft.preset}:${view}:${o.noteStarter}:${template.join('|')}`} view={view} template={template} starter={o.noteStarter} sort={isNoteSort(o.sort) ? o.sort : sortPref} modules={noteModules(o)} onChange={p => setOptions(p as Partial<ToolOptions>)} onSort={s => setOptions({ sort: s })}/>;
}
function TrackerFields({ draft, setOptions, setText, check }: FieldProps) {
    return <TrackerSettings o={draft.options} text={draft.text} setOptions={setOptions} setText={setText} check={check}/>;
}
function PlannerFields({ draft, setOptions, setText }: FieldProps) {
    return <PlannerSettings o={draft.options} text={draft.text} setOptions={setOptions} setText={setText}/>;
}
function WorkoutFields({ draft, setOptions, setText, check }: FieldProps) {
    const o = draft.options, modules = new Set(o.modules ?? []);
    if (o.layout === 'weekly')
        return <Group title="Planner">
    <Choice label="Weights in" value={o.unit ?? 'kg'} onChange={u => setOptions({ unit: u })}>{WORKOUT_UNITS.map(u => <option key={u} value={u}>{u}</option>)}</Choice>
    
    <Switch label="Auto-reset each week" hint={o.autoReset !== false ? 'Progress clears when a new week starts.' : 'Progress stays until you reset it.'} on={o.autoReset !== false} onChange={on => setOptions({ autoReset: on })}/>
  </Group>;
    const seeds = WORKOUT_TEMPLATES[draft.preset] ?? [];
    const days = new Set(seeds.map(x => x.section)).size;
    return <>
    <Group title="Session">
      <Choice label="Weights in" value={o.unit ?? 'kg'} onChange={u => setOptions({ unit: u })}>{WORKOUT_UNITS.map(u => <option key={u} value={u}>{u}</option>)}</Choice>
      <Row label="Rest between sets" hint="Seconds. Each exercise can change it."><input className="pl-in" type="number" min="5" max="900" aria-label="Rest between sets" value={draft.text.rest ?? ''} onChange={e => setText('rest', e.target.value)} {...check?.field('rest')}/></Row>
      {check?.message('rest', 'pl-error')}
      <Row label={modules.has('days') ? 'Days' : 'Blocks'} hint={modules.has('days') ? 'One block per day of the program. Comma-separated.' : 'The parts of a session. Comma-separated.'}><input className="pl-in" aria-label="Blocks" maxLength={500} value={draft.text.sections ?? ''} onChange={e => setText('sections', e.target.value)}/></Row>
    </Group>
    <Group title="Program">
      {WORKOUT_MODULES.map(m => <Switch key={m.id} label={m.name} hint={m.hint} on={modules.has(m.id)} onChange={on => setOptions({ modules: on ? [...modules, m.id] : [...modules].filter(x => x !== m.id) })}/>)}
      {seeds.length > 0 && <Switch label="Include the exercises" hint={`${seeds.length} exercises${days > 1 ? ` across ${days} ${modules.has('days') ? 'days' : 'blocks'}` : ''}, sets and reps filled in — weights are yours.`} on={draft.text.seed !== 'off'} onChange={on => setText('seed', on ? 'on' : 'off')}/>}
    </Group>
  </>;
}

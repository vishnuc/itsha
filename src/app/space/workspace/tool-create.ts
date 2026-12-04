import { lowerLabel, makerRecord } from "./tools.ts";
import type { ToolPrefs } from "./tool-prefs-schema.ts";
import { BOARD_SECTIONS, CUSTOM_PRESET, DEFAULT_GRID, DEFAULT_PRESET, KIND_LABEL, REST_DEFAULT, WORKOUT_SECTIONS, cleanOptions, cleanUrl, effectiveOptions, isDocKind, isoPlusDays, offeredPresets, presetIn, renameColMeta, slotRenames, youtubeId, type ToolKind, type ToolOptions } from "./tools.ts";
import { todoCreateCopy } from "./todo-create.ts";
import { USER_TEMPLATE_ID } from "./tools.ts";
import { libraryName } from "./planner-library-store.ts";
export type ToolDraft = {
    kind: ToolKind;
    name: string;
    preset: string;
    options: ToolOptions;
    text: Record<string, string>;
};
type Kind = Exclude<ToolKind, 'todo'>;
export const NAMED_KINDS = ['reminder', 'note', 'timer', 'embed'] as const;
export const isNamedKind = (k: ToolKind): k is (typeof NAMED_KINDS)[number] => (NAMED_KINDS as readonly string[]).includes(k);
const csv = (xs: readonly (string | number)[] | undefined) => (xs ?? []).join(', ');
const split = (text: string | undefined) => (text ?? '').split(',').map(s => s.trim()).filter(Boolean);
const NAME_MAX = 60;
export const seedPreset = (kind: Kind, preset: string) => (preset === CUSTOM_PRESET && kind !== 'workout') || presetIn(kind, preset) ? preset : DEFAULT_PRESET[kind];
const NONE_SEED: Partial<Record<Kind, ToolOptions>> = { planner: { listView: 'grid' } };
const NONE_COPY: Record<Kind, {
    title: string;
    noun: string;
    example: string;
}> = {
    tracker: { title: 'New tracker', noun: 'tracker', example: 'My tracker' },
    planner: { title: 'New planner', noun: 'planner', example: 'My planner' },
    workout: { title: 'New workout planner', noun: 'workout planner', example: 'My Program' },
    reminder: { title: 'New reminder list', noun: 'reminder list', example: 'Reminders' },
    note: { title: 'New notebook', noun: 'notebook', example: 'Notes' },
    timer: { title: 'New timer', noun: 'timer', example: 'Timer' },
    embed: { title: 'New media app', noun: 'media app', example: 'Media' },
    flowchart: { title: 'New flowchart', noun: 'flowchart', example: 'Product launch' },
    drawing: { title: 'New drawing', noun: 'drawing', example: 'Room layout' },
    ebook: { title: 'New ebook', noun: 'ebook reader', example: 'Course reader' },
    youtube: { title: 'New video', noun: 'video player', example: 'Morning stretch' },
    image: { title: 'New image app', noun: 'image app', example: 'Mood board' },
    text: { title: 'New text', noun: 'text block', example: 'Weekly focus' },
    ...makerRecord(m => ({ title: `New ${lowerLabel(m.label)}`, noun: lowerLabel(m.label), example: `My ${lowerLabel(m.label)}` })),
};
export const isUserTemplate = (kind: Kind, preset: string) => kind === 'planner' && USER_TEMPLATE_ID.test(preset);
export function createCopy(kind: ToolKind, preset: string) {
    if (kind === 'todo')
        return todoCreateCopy(preset);
    if (kind === 'planner' && USER_TEMPLATE_ID.test(preset)) {
        const name = libraryName(preset) ?? 'Your app';
        return { name, title: `New ${name}`, heading: `Create from “${name}”`, description: 'Your app.', placeholder: `e.g. ${name}` };
    }
    if (preset === CUSTOM_PRESET && kind !== 'workout') {
        const none = NONE_COPY[kind as Kind];
        return { name: KIND_LABEL[kind], title: none.title, heading: `Create ${/^[aeiou]/i.test(none.noun) ? 'an' : 'a'} ${none.noun}`,
            description: 'No template. Set it up in Customize.', placeholder: `e.g. ${none.example}` };
    }
    const template = presetIn(kind, seedPreset(kind, preset));
    const name = template?.name ?? KIND_LABEL[kind];
    const word = kind === 'workout' ? 'workout' : kind, lower = name.toLowerCase();
    const noun = template?.noun ?? (lower.endsWith(word) || lower.endsWith(`${word}s`) ? lower : `${lower} ${word}`);
    return {
        name, title: `New ${name}`, heading: `Create ${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`,
        description: template?.description ?? '',
        placeholder: `e.g. ${template?.example ?? `My ${kind}`}`,
    };
}
export function newToolDraft(kind: Kind, preset: string, currency = '', prefs?: ToolPrefs): ToolDraft {
    const id = isUserTemplate(kind, preset) ? preset : seedPreset(kind, preset);
    const template = presetIn(kind, id);
    const seed = structuredClone(template?.options ?? (id === CUSTOM_PRESET ? NONE_SEED[kind] : undefined) ?? {});
    if (kind === 'tracker' && template?.group === 'Money' && !seed.unit && currency)
        seed.unit = currency;
    if (prefs && kind === 'workout') {
        seed.unit = prefs.workout.unit;
        if (seed.rest === undefined)
            seed.rest = prefs.workout.rest;
    }
    if (prefs && kind === 'planner' && !prefs.planner.repeat && seed.features?.includes('routine')) {
        seed.features = seed.features.filter((f) => f !== 'routine');
        delete seed.reset;
        seed.modules = [...new Set([...(seed.modules ?? []), 'dated'])] as typeof seed.modules;
    }
    if (kind === 'planner' && seed.period === 'range' && !seed.range) {
        const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        seed.range = { start: isoPlusDays(today, 14), end: isoPlusDays(today, 20) };
    }
    const options = effectiveOptions(kind, '', seed);
    return { kind, name: '', preset: id, options, text: textOf(kind, options) };
}
export function userTemplateDraft(id: string, name: string, options: ToolOptions, start: string): ToolDraft {
    const o = effectiveOptions('planner', '', options);
    return { kind: 'planner', name, preset: id, options: o, text: { ...textOf('planner', o), tpl: 'loaded', start } };
}
export const trackerText = (o: ToolOptions): Record<string, string> => ({
    unit: o.unit ?? '', goal: o.goal ? String(o.goal.target) : '', from: o.goal?.from !== undefined ? String(o.goal.from) : '',
    tags: csv(o.tags), quick: csv(o.quick),
});
export function trackerTextPatch(k: string, text: Record<string, string>, o: ToolOptions): Partial<ToolOptions> | null {
    const v = text[k] ?? '';
    switch (k) {
        case 'unit': return { unit: v.trim() };
        case 'tags': return { tags: split(v).slice(0, 12) };
        case 'quick': return { quick: split(v).map(Number).filter(n => Number.isFinite(n) && n > 0) };
        case 'goal': {
            const n = Number(v);
            return o.goal && Number.isFinite(n) && n > 0 ? { goal: { ...o.goal, target: n } } : null;
        }
        case 'from': {
            if (!o.goal)
                return null;
            const rest = { ...o.goal };
            delete rest.from;
            if (!v.trim())
                return { goal: rest };
            const n = Number(v);
            return Number.isFinite(n) ? { goal: { ...rest, from: n } } : null;
        }
    }
    return null;
}
const timerText = (o: ToolOptions): Record<string, string> => ({
    seconds: String((o.seconds ?? 300) / 60), focus: String((o.focus ?? 1500) / 60), break: String((o.break ?? 300) / 60),
    work: String(o.work ?? 20), rest: String(o.rest ?? 10), rounds: String(o.rounds ?? 4),
});
type TimerKey = 'seconds' | 'work' | 'rest' | 'focus' | 'break' | 'rounds';
const timerKeys = (o: ToolOptions): TimerKey[] => {
    const mode = o.mode ?? 'countdown';
    return mode === 'countdown' ? ['seconds'] : mode === 'intervals' ? ['work', 'rest', 'rounds'] : mode === 'cycles' ? ['focus', 'break', 'rounds'] : [];
};
function timerLength(k: TimerKey, typed: string | undefined): number | null {
    const n = Number((typed ?? '').trim()), v = k === 'seconds' || k === 'focus' || k === 'break' ? n * 60 : n;
    return !(typed ?? '').trim() || !Number.isFinite(v) || Math.round(v) < 1 ? null : Math.round(v);
}
function timerLengths(o: ToolOptions, t: Record<string, string>): ToolOptions | null {
    const out: ToolOptions = {};
    for (const k of timerKeys(o)) {
        const v = timerLength(k, t[k]);
        if (v === null)
            return null;
        out[k] = v;
    }
    return out;
}
export function embedSource(o: ToolOptions, typed: string | undefined): string | null {
    const v = (typed ?? '').trim();
    if (!v)
        return '';
    if (o.media === 'youtube') {
        const id = youtubeId(v);
        return id ? `https://www.youtube.com/watch?v=${id}` : null;
    }
    return cleanUrl(v);
}
function namedOptions(d: ToolDraft): ToolOptions | null {
    const o = d.options;
    switch (d.kind) {
        case 'reminder': return { ...(o.defaultRepeat !== undefined ? { defaultRepeat: o.defaultRepeat } : {}), ...(o.defaultLead !== undefined ? { defaultLead: o.defaultLead } : {}) };
        case 'note': return { view: o.view, ...(o.template !== undefined ? { template: o.template } : {}), ...(o.noteStarter !== undefined ? { noteStarter: o.noteStarter } : {}),
            ...(o.sort !== undefined ? { sort: o.sort } : {}), ...(o.modules !== undefined ? { modules: o.modules } : {}) };
        case 'timer': {
            const lengths = timerLengths(o, d.text);
            return lengths && { mode: o.mode ?? 'countdown', ...lengths };
        }
        case 'embed': {
            const src = embedSource(o, d.text.src);
            return src === null ? null : { media: o.media ?? 'image', ...(src ? { src: [src] } : {}) };
        }
    }
    return null;
}
export function createProblems(d: ToolDraft): Partial<Record<'name' | 'src' | 'goal' | TimerKey, string>> {
    const out: Partial<Record<'name' | 'src' | 'goal' | TimerKey, string>> = {};
    if (!d.name.trim())
        out.name = 'Enter a name.';
    if (d.kind === 'timer')
        for (const k of timerKeys(d.options))
            if (timerLength(k, d.text[k]) === null)
                out[k] = 'Enter a number above zero.';
    if (d.kind === 'embed' && embedSource(d.options, d.text.src) === null)
        out.src = d.options.media === 'youtube'
            ? 'Enter a YouTube link or video ID, or leave the address empty.' : 'Enter an address that starts with http or https, or leave it empty.';
    if (d.kind === 'tracker' && d.options.goal && !(Number(d.text.goal) > 0 && Number.isFinite(Number(d.text.goal))))
        out.goal = `Enter a ${d.options.goal.kind === 'max' ? 'limit' : 'target'} above zero, or turn the goal off.`;
    const rest = Number(d.text.rest);
    if (d.kind === 'workout' && d.options.layout !== 'weekly' && d.text.rest?.trim() && !(Number.isInteger(rest) && rest >= 5 && rest <= 900))
        out.rest = 'Enter a rest from 5 to 900 seconds, or leave it empty.';
    return out;
}
export function namedPatch(d: ToolDraft): ToolOptions {
    if (!isNamedKind(d.kind) || d.preset === CUSTOM_PRESET)
        return {};
    const want = namedOptions(d), base = namedOptions(newToolDraft(d.kind, d.preset));
    if (!want)
        return {};
    return Object.fromEntries(Object.entries(want).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify((base as Record<string, unknown> | null)?.[k]))) as ToolOptions;
}
function textOf(kind: Kind, o: ToolOptions): Record<string, string> {
    if (isDocKind(kind))
        return {};
    switch (kind) {
        case 'reminder':
        case 'note': return {};
        case 'timer': return timerText(o);
        case 'embed': return { src: '' };
        case 'tracker': return trackerText(o);
        case 'planner': return {
            sections: csv(o.sections ?? BOARD_SECTIONS), slots: csv(o.grid?.cols ?? DEFAULT_GRID.cols), wip: o.wip ? String(o.wip) : '',
        };
        case 'workout': return { rest: String(o.rest ?? REST_DEFAULT), sections: csv(o.sections ?? WORKOUT_SECTIONS), seed: 'on' };
    }
}
export function createInput(draft: ToolDraft): {
    kind: Kind;
    preset: string;
    name: string;
    options?: ToolOptions;
} | null {
    const name = draft.name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (!name || draft.kind === 'todo')
        return null;
    const kind = draft.kind as Kind, o = draft.options, t = draft.text;
    if (isDocKind(kind))
        return { kind, preset: CUSTOM_PRESET, name, options: cleanOptions(kind, o) };
    if (isNamedKind(kind)) {
        if (draft.preset !== CUSTOM_PRESET)
            return { kind, preset: draft.preset, name };
        const options = namedOptions(draft);
        return options && { kind, preset: CUSTOM_PRESET, name, options: cleanOptions(kind, options) };
    }
    let options: ToolOptions;
    switch (kind) {
        case 'tracker': {
            options = { ...o };
            for (const k of ['unit', 'tags', 'quick', 'goal', 'from'])
                Object.assign(options, trackerTextPatch(k, t, options) ?? {});
            if (o.goal && !(Number(t.goal) > 0))
                options.goal = null;
            break;
        }
        case 'planner': {
            const view = o.listView ?? 'grid', features = o.features ?? [];
            const sections = split(t.sections), slots = split(t.slots);
            options = {
                ...o, listView: view, features,
                ...(view === 'board' || features.includes('sections') ? { sections: sections.length ? sections : BOARD_SECTIONS } : {}),
                ...(view === 'board' ? { wip: Math.max(0, Math.round(Number(t.wip) || 0)) } : {}),
                ...(view === 'grid' ? { grid: { ...o.grid, rows: o.grid?.rows ?? 'week', cols: slots.length ? slots.slice(0, 8) : DEFAULT_GRID.cols,
                        colMeta: renameColMeta(o.grid?.colMeta, slotRenames(o.grid?.cols ?? [], slots)) } } : {}),
            };
            break;
        }
        case 'workout': {
            if (o.layout === 'weekly') {
                options = { layout: 'weekly', unit: o.unit ?? 'kg', ...(o.autoReset === false ? { autoReset: false } : {}) };
                break;
            }
            const rest = Number(t.rest);
            const sections = split(t.sections);
            options = { ...o, rest: Number.isFinite(rest) && rest > 0 ? Math.round(rest) : REST_DEFAULT, sections: sections.length ? sections : WORKOUT_SECTIONS };
            break;
        }
    }
    return { kind, preset: CUSTOM_PRESET, name, options: cleanOptions(kind, { ...options, basedOn: draft.preset }) };
}
export function appOptions(draft: ToolDraft): ToolOptions | null {
    const input = createInput(draft);
    if (!input)
        return null;
    const named = isNamedKind(draft.kind) ? namedOptions(draft) : {};
    if (!named)
        return null;
    const options = cleanOptions(draft.kind, { ...draft.options, ...input.options, ...named, basedOn: draft.preset });
    delete options.madeFrom;
    return options;
}
export function readToolDraft(raw: string | null, kind: Kind, preset: string, currency = '', prefs?: ToolPrefs): ToolDraft {
    try {
        const d = JSON.parse(raw ?? 'null');
        if (d && d.kind === kind && typeof d.name === 'string' && typeof d.preset === 'string' && d.text && typeof d.text === 'object') {
            const text: Record<string, string> = {};
            for (const [k, v] of Object.entries(d.text as Record<string, unknown>))
                if (typeof v === 'string')
                    text[k] = v.slice(0, 500);
            const seed = newToolDraft(kind, d.preset, currency, prefs);
            return { kind, name: d.name.slice(0, NAME_MAX), preset: seed.preset, options: { ...seed.options, ...cleanOptions(kind, d.options) }, text: { ...seed.text, ...text } };
        }
    }
    catch { }
    return newToolDraft(kind, preset, currency, prefs);
}
export const templatesOf = (kind: Kind) => offeredPresets(kind);

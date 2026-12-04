import { BOARD_SECTIONS, CUSTOM_PRESET, DEFAULT_GRID, cleanOptions, effectiveOptions, presetIn, type ToolOptions } from "./tools.ts";
export type TodoDraft = {
    name: string;
    preset: string;
    options: ToolOptions;
    sections: string;
    slots: string;
    wip: string;
};
export function todoCreateCopy(preset: string) {
    const template = presetIn('todo', preset);
    const name = template?.name ?? 'To-do';
    const example: Record<string, string> = {
        general: 'Weekend plans', grocery: 'Weekly groceries', packing: 'Summer trip',
        assignments: 'This semester', project: 'Website launch', chores: 'Morning routine',
    };
    return { name, title: `New ${name}`, heading: `Create a ${name === 'Tasks' ? 'task' : name.toLowerCase()} list`,
        description: template?.description ?? 'A list that works your way.',
        placeholder: `e.g. ${example[preset] ?? 'Weekend plans'}` };
}
export function newTodoDraft(preset: string, layout?: ToolOptions['listView']): TodoDraft {
    const base = structuredClone(presetIn('todo', preset)?.options ?? {});
    const options = effectiveOptions('todo', '', layout && !base.listView ? { ...base, listView: layout } : base);
    return { name: '', preset, options, sections: (options.sections ?? BOARD_SECTIONS).join(', '),
        slots: (options.grid?.cols ?? DEFAULT_GRID.cols).join(', '), wip: options.wip ? String(options.wip) : '' };
}
export function todoCreateInput(draft: TodoDraft) {
    const name = draft.name.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name)
        return null;
    const { options: o } = draft;
    const view = o.listView ?? 'list', features = o.features ?? [];
    const split = (text: string) => text.split(',').map(s => s.trim()).filter(Boolean);
    const sections = split(draft.sections), slots = split(draft.slots);
    const options = cleanOptions('todo', { features, listView: view,
        ...(view === 'board' || features.includes('sections') ? { sections: sections.length ? sections : BOARD_SECTIONS } : {}),
        ...(view === 'board' ? { wip: Math.max(0, Number(draft.wip) || 0) } : {}),
        ...(view === 'grid' ? { grid: { rows: o.grid?.rows ?? 'week', cols: slots.length ? slots : DEFAULT_GRID.cols } } : {}),
        ...(features.includes('routine') ? { reset: o.reset ?? 'daily' } : {}),
        basedOn: draft.preset,
    });
    return { kind: 'todo' as const, preset: CUSTOM_PRESET, name, options };
}
export function readTodoDraft(raw: string | null, preset: string, layout?: ToolOptions['listView']): TodoDraft {
    try {
        const d = JSON.parse(raw ?? 'null');
        if (d && typeof d.name === 'string' && typeof d.preset === 'string' && typeof d.sections === 'string' && typeof d.slots === 'string' && typeof d.wip === 'string')
            return { name: d.name.slice(0, 60), preset: presetIn('todo', d.preset) ? d.preset : '', options: cleanOptions('todo', d.options), sections: d.sections.slice(0, 500), slots: d.slots.slice(0, 500), wip: d.wip.slice(0, 4) };
    }
    catch { }
    return newTodoDraft(preset, layout);
}

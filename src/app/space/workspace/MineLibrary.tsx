"use client";
import { PresentationWait } from "./presentation.tsx";
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type PointerEventHandler, type ReactNode } from "react";
import type { Local_24f561d1c574 } from "../../../local/adapters/unit_8d4d634ab5cefb83.ts";
import { local_e70d7d18b080 } from "../../../local/adapters/unit_b235d1ca4bb3f890.ts";
import { CHROME } from "./icons.ts";
import { RowMenu } from "./bodies/RowMenu.tsx";
import { WIcon } from "./WIcon.tsx";
import { AppArt } from "./AppArt.tsx";
import { toolArt } from "./app-art.ts";
import { ScrollRow } from "./ScrollRow.tsx";
import { keepKeyboard } from "./phone-viewport.ts";
import { LIBRARY_NAME_MAX, libraryKind, type LibraryEntry, type TemplatePayload } from "./planner-library.ts";
import { deleteLibrary, libraryPayload, updateLibrary } from "./planner-library-store.ts";
import { PICKER_GROUPS, displayGroup, gateAppForKey, searchRank, type PickerGroup } from "./picker-catalog.ts";
import { CUSTOM_PRESET, createKey, toolWhat, type ToolOptions, type ToolSummary } from "./tools.ts";
import type { FavouriteRef } from "./widget-favourites-schema.ts";
import { savedWidgetGroup, savedWidgetLine, savedWidgetParent } from "./widget-groups.ts";
import { trackEvent } from "../../../local/adapters/unit_68f9db7fe6dff8bc.ts";
import { appKind } from "../../../local/adapters/unit_844f916d967a9e08.ts";
import { blockWidget, demoNeedsPlan, type GateApp } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { usePickerDrag } from "./use-picker-drag.ts";
import { revealOnFocus, useDeferredMount } from "./deferred-drawer-content.tsx";
export type MineTab = "all" | PickerGroup;
export type MineSort = "new" | "old" | "name";
export type MinePanel = {
    tid: string;
    name: string;
    group: PickerGroup;
    description: string;
    key: string;
};
export const TEMPLATE_ICON = "M9 9.5A1.5 1.5 0 0 1 10.5 8h8A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5ZM15 8V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H9";
const shortDateFmt = typeof Intl !== "undefined" ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }) : null;
export const dateLabel = (ms: number) => ms ? (shortDateFmt ? shortDateFmt.format(ms) : new Date(ms).toLocaleDateString([], { day: "numeric", month: "short" })) : "";
export const PickerDemoKey = createContext<string | undefined>(undefined);
export const DeferredPickerRows = createContext<boolean | undefined>(undefined);
export const PickerRow = memo(function PickerRow({ name, icon, art, detail, controls, secondary, actions, favourite, onAdd, onPointerDown, onPointerEnter, disabled, busy, demoKey, demoApp, actionLabel, className = "", hitClassName = "", hitProps, data }: {
    name: string;
    icon: ReactNode;
    art?: string;
    detail?: ReactNode;
    controls?: ReactNode;
    secondary?: ReactNode;
    actions?: ReactNode;
    favourite?: {
        on: boolean;
        toggle: () => void;
        busy?: boolean;
    };
    onAdd: () => void;
    onPointerDown?: PointerEventHandler<HTMLElement>;
    onPointerEnter?: PointerEventHandler<HTMLElement>;
    disabled?: boolean;
    busy?: boolean;
    demoKey?: string;
    demoApp?: GateApp;
    actionLabel?: string;
    className?: string;
    hitClassName?: string;
    hitProps?: ButtonHTMLAttributes<HTMLButtonElement>;
    data?: Record<`data-${string}`, string>;
}) {
    const deferred = useContext(DeferredPickerRows);
    const { ref, ready, reveal } = useDeferredMount<HTMLDivElement>(deferred === true, ".tw-pcontent", deferred === undefined);
    const inheritedKey = useContext(PickerDemoKey);
    const key = demoKey ?? inheritedKey;
    const demo = demoNeedsPlan(key);
    const named = () => demoApp ?? { name, description: typeof detail === "string" ? detail : key ? gateAppForKey(key)?.description ?? "" : "" };
    const refusedDrag = useRef(false);
    const gateDrag = usePickerDrag<{
        key: string;
        app: GateApp;
    }>(false, (_, payload) => {
        refusedDrag.current = blockWidget(payload.key, payload.app);
    }, true);
    const three = !!detail && !!controls;
    const canFocus = demo || (!disabled && !busy) || !!controls || !!secondary || !!actions || !!favourite;
    return <div ref={ref} role="listitem" className={`tw-picker-item${three ? " tw-picker-three" : ""}${disabled && !demo ? " tw-picker-item-disabled" : ""}${className ? ` ${className}` : ""}`} data-demo-unavailable={demo || undefined} {...data} data-has-controls={!!controls || undefined} data-deferred={!ready || undefined} aria-label={ready ? undefined : name} tabIndex={!ready && canFocus ? 0 : undefined} {...(!ready ? keepKeyboard : {})} onClick={ready ? undefined : reveal} onFocus={!ready ? event => revealOnFocus(event, reveal) : undefined}>
    {ready && <><button type="button" className={`tw-picker-item-hit${hitClassName ? ` ${hitClassName}` : ""}`} aria-label={demo ? `${name}, Needs Plus or Pro` : actionLabel ?? (disabled ? `${name} is already open in this Space` : `Add ${name} to your Space`)} title={demo ? "Needs Plus or Pro" : actionLabel ?? (disabled ? "Already open in this Space" : "Click to add · drag to place")} disabled={!demo && (disabled || busy)} onPointerEnter={demo ? undefined : onPointerEnter} onPointerDown={demo && key ? event => { refusedDrag.current = false; gateDrag(event, { key, app: named() }); } : onPointerDown} onClick={event => {
                if (demo && key) {
                    if (event.detail > 0 && refusedDrag.current) {
                        refusedDrag.current = false;
                        return;
                    }
                    if (blockWidget(key, named()))
                        return;
                }
                onAdd();
            }} {...hitProps}>
      <span className="tw-picker-item-icon" aria-hidden="true">{art ? <AppArt id={art}/> : icon}</span>
      <span className="tw-picker-item-copy"><strong>{name}</strong>{detail && <span className="tw-picker-item-detail">{detail}</span>}</span>
    </button>
    {controls && <div className="tw-picker-bottom-slot">{controls}</div>}
    {demo && <span className="tw-demo-plus tw-picker-demo-plus" role="img" aria-label="Needs Plus or Pro">Plus</span>}
    {(secondary || actions || favourite) && <div className="tw-picker-item-controls">
      {(secondary || actions) && <div className="tw-picker-secondary-slot">{secondary}{actions}</div>}
      {favourite && <button type="button" className={`tw-picker-star${favourite.on ? " on" : ""}`} aria-pressed={favourite.on} aria-label={favourite.on ? "Remove from favorites" : "Add to favorites"} title={favourite.on ? "Remove from favorites" : "Add to favorites"} disabled={favourite.busy} {...keepKeyboard} onClick={favourite.toggle}><WIcon d={CHROME.star}/></button>}
    </div>}</>}
  </div>;
});
export function RowFacts({ parent, template = false, facts }: {
    parent: string;
    template?: boolean;
    facts?: string;
}) {
    return <><ParentTag name={parent} template={template}/>{facts && <span className="tw-picker-quiet">· {facts}</span>}</>;
}
export function ParentTag({ name, template = false }: {
    name: string;
    template?: boolean;
}) {
    return <span className={`tw-picker-parent${template ? " tw-picker-parent-template" : ""}`} title={name}><span>{name}</span></span>;
}
const appOptions = new Map<string, {
    version: string;
    options: ToolOptions;
}>();
const appReads = new Map<string, Promise<void>>();
const appVersion = (e: LibraryEntry) => `${e.updatedAt}:${e.rev ?? ""}`;
const knownOptions = (library: LibraryEntry[]): Record<string, ToolOptions> => Object.fromEntries(library.flatMap((e): [
    string,
    ToolOptions
][] => {
    const known = appOptions.get(e.id);
    return known && known.version === appVersion(e) ? [[e.id, known.options]] : [];
}));
export async function prefetchAppOptions(library: LibraryEntry[], stillOpen: () => boolean): Promise<void> {
    let cursor = 0;
    const worker = async () => {
        while (cursor < library.length) {
            if (!stillOpen() || document.hidden)
                return;
            const e = library[cursor++];
            if (e.type !== "template" || appOptions.get(e.id)?.version === appVersion(e))
                continue;
            const version = appVersion(e), key = `${e.id}@${version}`;
            let read = appReads.get(key);
            if (!read) {
                read = libraryPayload(e.id).then(payload => {
                    const options = (payload as TemplatePayload | null)?.options;
                    if (options)
                        appOptions.set(e.id, { version, options });
                }).finally(() => appReads.delete(key));
                appReads.set(key, read);
            }
            await read;
        }
    };
    await Promise.all(Array.from({ length: Math.min(3, library.length) }, worker));
}
export { savedWidgetParent };
type Entry = {
    id: string;
    name: string;
    date: number;
    words: string;
    group: PickerGroup;
    favourite: boolean;
} & ({
    kind: "tools";
    tool: ToolSummary;
} | {
    kind: "local_eea82f53ecae";
    local_a39a7ffad4a3: Local_24f561d1c574;
} | {
    kind: "templates";
    entry: LibraryEntry;
} | {
    kind: "panel";
    panel: MinePanel;
});
const GROUP_NAME_BY_ID = new Map(PICKER_GROUPS.map(g => [g.id, g.name] as const));
function LazyLibraryEntry({ name, three, eager, render }: {
    name: string;
    three: boolean;
    eager?: boolean;
    render: () => ReactNode;
}) {
    const deferred = useContext(DeferredPickerRows);
    const wrapper = useRef<HTMLDivElement>(null);
    const { ref, ready, reveal } = useDeferredMount<HTMLDivElement>(deferred === true, ".tw-pcontent", deferred === undefined || eager);
    return <div className="tw-picker-lazy-entry" ref={wrapper}>
    {ready ? <DeferredPickerRows.Provider value={undefined}>{render()}</DeferredPickerRows.Provider>
            : <div ref={ref} role="listitem" className={`tw-picker-item${three ? " tw-picker-three" : ""}`} data-deferred="" aria-label={name} tabIndex={0} {...keepKeyboard} onClick={reveal} onFocus={event => revealOnFocus(event, reveal, () => wrapper.current)}/>}
  </div>;
}
export default function MineLibrary({ view, tools, local_eea82f53ecae, local_c68f4e863f6c, library, libraryLoaded, libraryError, query, onClearSearch, local_2b085401b575, onRetryLibrary, renderTool, local_8cdb93783304, panels, renderPanel, dragOf, onRemoveTools, onBrowse, onCreateApp, onAddApp, highlighted, tab, setTab, sort, favourites, }: {
    view: "widgets" | "templates";
    tab: MineTab;
    setTab: (tab: MineTab) => void;
    sort: MineSort;
    tools: ToolSummary[];
    local_eea82f53ecae: Local_24f561d1c574[] | null;
    local_c68f4e863f6c: boolean;
    panels: MinePanel[];
    renderPanel: (panel: MinePanel) => ReactNode;
    library: LibraryEntry[];
    libraryLoaded: boolean;
    libraryError: boolean;
    query: string;
    onClearSearch: () => void;
    local_2b085401b575: () => void;
    onRetryLibrary: () => void;
    renderTool: (tool: ToolSummary) => ReactNode;
    local_8cdb93783304: (local_a39a7ffad4a3: Local_24f561d1c574) => ReactNode;
    dragOf: (key: string) => PointerEventHandler<HTMLElement> | undefined;
    onRemoveTools: (tools: ToolSummary[]) => void;
    onCreateApp: () => void;
    onAddApp: (key: string, name: string) => void;
    highlighted: string | null;
    onBrowse: (group: "tools" | "local_eea82f53ecae") => void;
    favourites: {
        has: (ref: FavouriteRef) => boolean;
        toggle: (ref: FavouriteRef) => void;
    };
}) {
    const [options, setOptions] = useState<Record<string, ToolOptions>>(() => knownOptions(library));
    useEffect(() => {
        if (view !== "templates")
            return;
        let live = true;
        const show = () => {
            if (live && !document.hidden)
                setOptions(current => {
                    const next = knownOptions(library);
                    return Object.keys(next).length === Object.keys(current).length && Object.entries(next).every(([id, o]) => current[id] === o) ? current : next;
                });
        };
        let reading = false, again = false;
        const read = () => {
            if (!live || document.hidden)
                return;
            if (reading) {
                again = true;
                return;
            }
            reading = true;
            void prefetchAppOptions(library, () => live).then(show).finally(() => {
                reading = false;
                if (again && live) {
                    again = false;
                    read();
                }
            });
        };
        show();
        read();
        document.addEventListener("visibilitychange", read);
        return () => { live = false; document.removeEventListener("visibilitychange", read); };
    }, [view, library]);
    const libraryNames = useMemo(() => new Map(library.map(e => [e.id, e.name] as const)), [library]);
    const libraryDescriptions = useMemo(() => new Map(library.filter(e => e.type === "template").map(e => [e.id, e.description] as const)), [library]);
    const entries = useMemo<Entry[]>(() => view === "templates" ? [
        ...library.filter(entry => entry.type === "template").map(entry => {
            const tool = { kind: libraryKind(entry), preset: CUSTOM_PRESET, options: options[entry.id] };
            const parent = savedWidgetParent(tool);
            return { kind: "templates" as const, id: entry.id, name: entry.name, date: entry.updatedAt * 1000,
                words: `${entry.name} ${entry.description} ${parent.name}`.toLowerCase(), group: displayGroup(savedWidgetGroup(tool)), favourite: favourites.has(`t:${entry.id}`), entry };
        })
    ] : [
        ...tools.map(tool => {
            const own = savedWidgetGroup(tool);
            return { kind: "tools" as const, id: tool.id, name: tool.name, date: tool.createdAt * 1000,
                words: `${tool.name} ${toolWhat(tool.kind, tool.preset, tool.options)} ${savedWidgetParent(tool).name} ${libraryNames.get(tool.options?.madeFrom ?? "") ?? ""} ${GROUP_NAME_BY_ID.get(own) ?? ""}`.toLowerCase(),
                group: displayGroup(own), favourite: tool.favourite, tool };
        }),
        ...panels.map(panel => ({ kind: "panel" as const, id: "space-panel:" + panel.tid, name: panel.name, date: 0,
            group: displayGroup(panel.group), words: `${panel.name} ${panel.description} ${GROUP_NAME_BY_ID.get(panel.group) ?? ""}`.toLowerCase(), favourite: false, panel })),
        ...(local_eea82f53ecae ?? []).map(local_a39a7ffad4a3 => ({ kind: "local_eea82f53ecae" as const, id: local_a39a7ffad4a3.id, name: local_a39a7ffad4a3.name,
            date: local_a39a7ffad4a3.created_at ?? 0, words: `${local_a39a7ffad4a3.name} ${local_a39a7ffad4a3.description ?? ""} ${local_e70d7d18b080(local_a39a7ffad4a3.local_9372c470eead) ? "image photo" : "text"}local_f905baf90c00`.toLowerCase(), group: "local_eea82f53ecae" as const,
            favourite: favourites.has(`a:${local_a39a7ffad4a3.id}`), local_a39a7ffad4a3 }))
    ], [view, tools, panels, local_eea82f53ecae, library, libraryNames, options, favourites.has]);
    const { categories, groupCounts } = useMemo(() => {
        const counts = new Map<PickerGroup, number>();
        for (const e of entries)
            counts.set(e.group, (counts.get(e.group) ?? 0) + 1);
        return { categories: PICKER_GROUPS.filter(g => g.id !== "mine" && (counts.get(g.id) ?? 0) > 0), groupCounts: counts };
    }, [entries]);
    const category = categories.some(g => g.id === tab) ? tab : "all";
    const tokens = useMemo(() => query.toLowerCase().trim().split(/\s+/).filter(Boolean), [query]);
    const shown = useMemo(() => {
        const rows = entries.filter(e => (category === "all" || e.group === category) && tokens.every(token => e.words.includes(token)));
        const ranks = sort === "new" && tokens.length ? new Map(rows.map(e => [e, searchRank(query, e.name)])) : null;
        return rows.sort((a, b) => (ranks ? ranks.get(a)! - ranks.get(b)! : 0)
            || (sort === "name" ? a.name.localeCompare(b.name) : sort === "old" ? a.date - b.date : b.date - a.date) || a.name.localeCompare(b.name));
    }, [entries, category, tokens, sort, query]);
    const loading = view === "templates" ? !libraryLoaded && !libraryError : !local_eea82f53ecae && !local_c68f4e863f6c;
    const unavailable = view === "templates" ? libraryError : local_c68f4e863f6c;
    const filteredTools = useMemo(() => tools.filter(t => category === "all" || displayGroup(savedWidgetGroup(t)) === category), [tools, category]);
    const hasStars = useMemo(() => shown.some(e => e.favourite), [shown]);
    const label = view === "templates" ? "Templates" : "My Apps";
    const renderEntry = (item: Entry) => {
        if (item.kind === "tools")
            return renderTool(item.tool);
        if (item.kind === "panel")
            return renderPanel(item.panel);
        if (item.kind === "local_eea82f53ecae")
            return local_8cdb93783304(item.local_a39a7ffad4a3);
        const e = item.entry, kind = libraryKind(e), key = createKey(kind, e.id);
        const base = { kind, preset: CUSTOM_PRESET, options: options[e.id] }, parent = savedWidgetParent(base);
        return <PickerRow name={e.name} className={highlighted === e.id ? "tw-app-highlight" : undefined} icon={<WIcon d={parent.icon}/>} art={toolArt(kind)} detail={e.description || savedWidgetLine(base)} controls={<RowFacts parent={parent.name} facts={dateLabel(item.date)}/>} onPointerDown={dragOf(key)} onAdd={() => { trackEvent("template_use", { kind: appKind(kind) }); onAddApp(key, e.name); }} favourite={{ on: item.favourite, toggle: () => favourites.toggle(`t:${e.id}`) }} actions={<RowMenu name={e.name} rename={{ heading: "Rename template", field: "Template name", max: LIBRARY_NAME_MAX, onSave: async (name) => {
                        const result = await updateLibrary(e.id, { name });
                        if (!result.ok)
                            throw Error(result.message);
                    } }} remove={{ label: `Delete ${e.name}`, description: "This template is deleted from Templates on every device. Apps already made from it keep their data.", onConfirm: () => deleteLibrary(e.id) }}/>}/>;
    };
    const pinned = highlighted ? shown.find(e => e.id === highlighted) : undefined;
    const drawerActive = useContext(DeferredPickerRows);
    const eagerIds = useMemo(() => drawerActive === true ? new Set([...shown.filter(e => e.favourite), ...shown.filter(e => !e.favourite)]
        .filter(e => e.id !== pinned?.id).slice(0, pinned ? 9 : 10).map(e => e.id)) : new Set<string>(), [shown, pinned, drawerActive]);
    const threeLines = (item: Entry) => item.kind === "panel" || item.kind === "tools" && !!(libraryDescriptions.get(item.tool.options?.madeFrom ?? "") || savedWidgetLine(item.tool))
        || item.kind === "templates" && !!(item.entry.description || savedWidgetLine({ kind: libraryKind(item.entry), preset: CUSTOM_PRESET, options: options[item.entry.id] }));
    return <section className="tw-pgroup tw-picker-library">
    <div className="tw-picker-library-filters">
      <ScrollRow waitForInitialLayout className="tw-picker-category-row" contentClassName="tw-picker-categories" selectedKey={`${view}:${category}`} role="group" aria-label={`Filter ${label} by category`}>
        {[{ id: "all" as const, name: "All", icon: CHROME.gridadd }, ...categories].map(g => <button key={g.id} type="button" aria-pressed={category === g.id} onClick={() => setTab(g.id)} {...keepKeyboard}>
          <WIcon d={g.icon}/><span>{g.name}</span><small>{g.id === "all" ? entries.length : groupCounts.get(g.id) ?? 0}</small>
        </button>)}
      </ScrollRow>
      {view === "widgets" && !query.trim() && filteredTools.length > 0 && <button type="button" className="tw-premove-all" aria-label={panels.length ? "Remove all saved apps in this category" : "Remove all apps in this category"} title={panels.length ? "Remove all saved apps in this category" : "Remove all apps in this category"} {...keepKeyboard} onClick={() => onRemoveTools(filteredTools)}><WIcon d={CHROME.trash}/><span>Remove all</span></button>}
    </div>
    <div className="tw-mine-count" role="status">{loading ? <PresentationWait>Loading…</PresentationWait> : <>{shown.length} {shown.length === 1 ? "item" : "items"}</>}</div>
    <div className="tw-picker-library-items" aria-busy={loading}>
      {unavailable && <div className="tw-mine-notice" role="alert">Couldn’t load {view === "templates" ? "your templates" : "local_7c9ddf3ecc19"}.<button type="button" onClick={view === "templates" ? onRetryLibrary : local_2b085401b575}>Try again</button></div>}
      {pinned && <div className="tw-picker-rows" role="list"><DeferredPickerRows.Provider value={drawerActive === true ? undefined : drawerActive}>{renderEntry(pinned)}</DeferredPickerRows.Provider></div>}
      {shown.length > 0 && ([true, false] as const).map(starred => {
            const rows = shown.filter(e => e.favourite === starred && e.id !== pinned?.id);
            if (!rows.length)
                return null;
            return <section key={String(starred)} className="tw-picker-list-group" aria-label={hasStars ? starred ? "Favorites" : "Everything else" : undefined}>
          {hasStars && <h4>{starred ? "Favorites" : "Everything else"}</h4>}
          <div className="tw-picker-rows" role="list">
            {rows.map(item => item.kind === "local_eea82f53ecae"
                    ? <div key={item.id} className="tw-picker-lazy-entry"><DeferredPickerRows.Provider value={eagerIds.has(item.id) ? undefined : drawerActive}>{renderEntry(item)}</DeferredPickerRows.Provider></div>
                    : <LazyLibraryEntry key={item.id} name={item.name} three={threeLines(item)} eager={eagerIds.has(item.id)} render={() => renderEntry(item)}/>)}
          </div>
        </section>;
        })}
      {loading && !shown.length && <PresentationWait><div className="tw-list-empty tw-picker-empty" role="status"><WIcon d={view === "templates" ? TEMPLATE_ICON : CHROME.tiled}/><strong>Loading {label}…</strong></div></PresentationWait>}
      {!shown.length && !loading && !unavailable && <div className="tw-list-empty tw-picker-empty">
        <WIcon d={tokens.length ? CHROME.search : view === "templates" ? TEMPLATE_ICON : CHROME.tiled}/>
        <strong>{tokens.length ? `No matching ${view === "templates" ? "templates" : "apps"}` : view === "templates" ? "Your templates go here." : "Your apps go here"}</strong>
        {null}
        <button type="button" className="tw-btn tw-btn-sm" onClick={() => tokens.length ? onClearSearch() : view === "templates" ? onCreateApp() : onBrowse("tools")}>{tokens.length ? "Clear search" : view === "templates" ? "Create template" : "Open Apps"}</button>
      </div>}
    </div>
  </section>;
}

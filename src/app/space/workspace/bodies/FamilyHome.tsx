"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BASE_KEY_OF, CUSTOM_PRESET, DEFAULT_PRESET, KIND_PLURAL, USER_TEMPLATE_ID, offeredPresets, type ToolKind, type ToolSummary } from "../tools.ts";
import { APP_LIMIT_EVENT, blockAppCreate, refreshTools, useToolsStore, type OnAppLimit } from "../tools-store.ts";
import { currentNamespace } from "../persist.ts";
import { findTools, type ToolSort } from "../tool-experience.ts";
import { CUSTOM_TAB, familyHasTool, familyIcon, familyTemplates, hasTemplates, navLabel, templateTab, type Family } from "../panel-nav.ts";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { ToolFrame } from "./ToolFrame.tsx";
import { warmBodies } from "./index.ts";
import ToolSearch from "./ToolSearch.tsx";
import { ToolHeaderSearch, type ToolMoreItem } from "./ToolMoreMenu.tsx";
import TodoCreate from "./TodoCreate.tsx";
import ToolCreate, { AppInstance } from "./ToolCreate.tsx";
import PanelLoader from "../PanelLoader.tsx";
import { isPublicView } from "../public/public-mode.ts";
import { useWidget } from "../widget-context.tsx";
import { useAutoCreate, uniqueAppName } from "../auto-create.ts";
import { createCopy } from "../tool-create.ts";
import { libraryName } from "../planner-library-store.ts";
import { SavedToolRow, useRowMotion, useStars } from "./SavedToolRow.tsx";
export default function FamilyHome({ family, kind, preset, canEdit, onOpen, onBack }: {
    family: Family;
    kind?: ToolKind;
    preset?: string;
    canEdit: boolean;
    onOpen: (tool: ToolSummary, element: Element, created?: boolean) => void;
    onBack?: (element: Element) => void;
}) {
    const { tools, loaded, error: loadError = false } = useToolsStore();
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const [tab, setTab] = useState("all");
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [sort, setSort] = useState<ToolSort>("favourites");
    const [making, setMaking] = useState<{
        kind: ToolKind;
        preset: string;
    } | null>(null);
    const [formShown, setFormShown] = useState(false);
    const showForm = useCallback(() => setFormShown(true), []);
    const busy = !!making && !formShown;
    const stars = useStars();
    const root = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
    const mine = useMemo(() => tools.filter(t => familyHasTool(family, t)), [tools, family]);
    const tagged = useMemo(() => hasTemplates(family), [family]);
    const all = useMemo(() => familyTemplates(family), [family]);
    const tabs = useMemo(() => {
        if (!tagged)
            return [];
        const counts = new Map<string, number>();
        for (const tool of mine) {
            const key = templateTab(tool);
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return all.map(t => ({ ...t, count: counts.get(t.id) ?? 0 })).filter(t => t.count);
    }, [tagged, all, mine]);
    const current = tabs.length > 1 && tabs.some(t => t.id === tab) ? tab : "all";
    const inTab = useMemo(() => current === "all" ? mine : mine.filter(t => templateTab(t) === current), [current, mine]);
    const shown = useMemo(() => findTools(stars.apply(inTab), query, sort), [stars.apply, inTab, query, sort]);
    useRowMotion(list, shown.map(t => `${t.id}${t.favourite ? "*" : ""}`).join());
    const noun = family.kinds.length === 1 && !family.preset ? KIND_PLURAL[family.kinds[0]] : "apps";
    const nameOf = (t: ToolSummary) => all.find(x => x.id === templateTab(t))?.name ?? "Customized";
    const target = (): {
        kind: ToolKind;
        preset: string;
    } => {
        if (family.preset)
            return { kind: family.kinds[0], preset: family.preset };
        const t = all.find(x => x.id === current);
        if (t?.kind && t.preset)
            return { kind: t.kind, preset: offeredPresets(t.kind).some(p => p.id === t.preset) ? t.preset : DEFAULT_PRESET[t.kind] };
        const first = family.kinds[0];
        if (current === CUSTOM_TAB)
            return { kind: first, preset: CUSTOM_PRESET };
        return kind && family.kinds.includes(kind) ? { kind, preset: preset ?? family.preset ?? DEFAULT_PRESET[kind] } : { kind: first, preset: family.preset ?? DEFAULT_PRESET[first] };
    };
    const start = () => {
        if (making)
            return;
        const next = target();
        if (blockAppCreate(next.kind, "app-limit"))
            return;
        warmBodies([createdBodyKey(next.kind, next.preset)]);
        setFormShown(false);
        setMaking(next);
    };
    const stop = () => { setMaking(null); setFormShown(false); };
    const namespace = currentNamespace();
    const onLimit: OnAppLimit = limit => {
        if (formShown || namespace !== currentNamespace())
            return false;
        flushSync(() => {
            stop();
            if (!limit.gated)
                window.dispatchEvent(new CustomEvent(APP_LIMIT_EVENT, { detail: { namespace, limit } }));
        });
        return true;
    };
    const opened = (tool: ToolSummary) => flushSync(() => {
        stop();
        if (root.current)
            onOpen(tool, root.current, true);
    });
    const createButton = <button type="button" className="tf-create" aria-disabled={busy || undefined} aria-busy={busy || undefined} aria-label={busy ? "Creating…" : undefined} onClick={start}>
    <WIcon d={busy ? CHROME.spinner : CHROME.plus} className={busy ? "wc-spin" : undefined}/>New</button>;
    const mobileItems: ToolMoreItem[] = mine.length ? [
        { label: "Search", icon: CHROME.search, onSelect: () => setSearchOpen(true) },
        { label: "Sort", submenu: ([["favourites", "Favorites first"], ["recent", "Newest first"], ["name", "Name A–Z"]] as const).map(([id, label]) => ({
                label, checked: sort === id, onSelect: () => setSort(id),
            })) },
        ...(tabs.length > 1 ? [{ label: "Templates", submenu: [{ id: "all", name: "All", count: mine.length }, ...tabs].map(t => ({
                    label: `${t.name} (${t.count})`, checked: current === t.id, onSelect: () => setTab(t.id),
                })) }] : [])
    ] : [];
    return <div className="tool-family" ref={root}>
    {making && <CreateForm kind={making.kind} preset={making.preset} auto quiet={!formShown} onForm={showForm} onCancel={stop} onCreated={opened} onLimit={onLimit}/>}
    {!formShown && <ToolFrame kind={family.kinds[0]} toolId={null} title={family.name} icon={familyIcon(family)} hideParent={!!family.preset} onBack={onBack && (() => root.current && onBack(root.current))} backLabel={navLabel(family.group)} aside={createButton} mobilePrimary={createButton} mobileItems={mobileItems} mobileSearch={(searchOpen || !!query) && mine.length ? <ToolHeaderSearch autoFocus={searchOpen} label={`Search ${family.name}`} value={query} onChange={setQuery} count={shown.length} onClose={() => { setSearchOpen(false); setQuery(""); }}/> : undefined}>
      <div className="tool-home" ref={list}>
        {loaded && (!mobileHeader && tabs.length > 1 ? <div className="tool-home-tabs" role="tablist" aria-label={`${family.name} templates`}>
          {[{ id: "all", name: "All", count: mine.length }, ...tabs].map(t => <button key={t.id} type="button" role="tab" aria-selected={current === t.id} onClick={() => setTab(t.id)}>{t.name}<small>{t.count}</small></button>)}
        </div> : <div className="tool-home-head"><h3>Saved {noun}</h3><span>{mine.length}</span></div>)}
        {!mobileHeader && !!mine.length && <ToolSearch value={query} onChange={setQuery} label={`Search ${family.name}`} count={shown.length}>
          <span className="ws-select">
            <select data-view-control aria-label={`Sort saved ${noun}`} value={sort} onChange={e => setSort(e.target.value as ToolSort)}>
              <option value="favourites">Favorites first</option><option value="recent">Newest first</option><option value="name">Name A–Z</option>
            </select>
            <WIcon d={CHROME.chevron}/>
          </span>
        </ToolSearch>}
        {!loaded ? loadError ? <p role="alert">Could not load your apps. <button type="button" className="tw-btn tool-home-retry" onClick={() => void refreshTools()}>Retry</button></p>
                : <PanelLoader name="your apps"/>
                : !mine.length ? <div className="tool-home-empty"><strong>Nothing in {family.name} yet</strong><p>Use New to make one. It stays here when you close it.</p></div>
                    : !shown.length ? <div className="tool-home-empty"><strong>No matching {noun}</strong><p>Try another name or clear the search.</p></div>
                        : <div className="tool-home-list" role="list">{shown.map(t => <SavedToolRow key={t.id} tool={t} canEdit={canEdit} stars={stars} onOpen={onOpen} tag={tagged ? <span className="tool-home-tags"><span className="tool-tag" data-custom={templateTab(t) === CUSTOM_TAB || undefined}>{nameOf(t)}</span></span> : null}/>)}</div>}
      </div>
    </ToolFrame>}
  </div>;
}
const createdBodyKey = (kind: ToolKind, preset: string) => kind === "note" && (preset === "affirmations" || preset === "local_4e904c2bdd61" || preset === "musicplayer") ? preset : kind === "note" && preset === "voice" ? "voice-notes" : BASE_KEY_OF[kind];
export function CreateForm({ kind, preset, onCreated, onCancel, initialName, leaveLabel, auto: autoAsked, quiet, onForm, onLimit }: {
    kind: ToolKind;
    preset: string;
    onCreated: (tool: ToolSummary) => void;
    onCancel: () => void;
    initialName?: string;
    leaveLabel?: string;
    auto?: boolean;
    quiet?: boolean;
    onForm?: () => void;
    onLimit?: OnAppLimit;
}) {
    useEffect(() => { warmBodies([createdBodyKey(kind, preset)]); }, [kind, preset]);
    const widget = useWidget(), { tools, loaded, error: loadError = false } = useToolsStore(), setting = useAutoCreate();
    const auto = !!autoAsked && setting !== false && !!widget?.canEdit && !widget.foreign && !loadError;
    const [autoName, setAutoName] = useState<string | null>(null);
    if (auto && loaded && autoName === null)
        setAutoName(uniqueAppName(initialName ?? (libraryName(preset) || createCopy(kind, preset).name), tools.map(t => t.name)));
    if (auto && (autoName === null || setting === null))
        return quiet ? null : <PanelLoader name={initialName} delay/>;
    if (auto && autoName !== null) {
        if (USER_TEMPLATE_ID.test(preset))
            return <AppInstance key={`${kind}:${preset}`} kind={kind} preset={preset} initialName={autoName} auto quiet={quiet} onForm={onForm} leaveLabel={leaveLabel} onCreated={onCreated} onCancel={onCancel} onLimit={onLimit}/>;
        if (kind === "todo")
            return <TodoCreate preset={preset} initialName={autoName} auto quiet={quiet} onForm={onForm} leaveLabel={leaveLabel} onCreated={onCreated} onCancel={onCancel} onLimit={onLimit}/>;
        return <ToolCreate kind={kind} preset={preset} initialName={autoName} auto quiet={quiet} onForm={onForm} leaveLabel={leaveLabel} onCreated={onCreated} onCancel={onCancel} onLimit={onLimit}/>;
    }
    if (USER_TEMPLATE_ID.test(preset))
        return <AppInstance key={`${kind}:${preset}`} kind={kind} preset={preset} initialName={initialName} onForm={onForm} leaveLabel={leaveLabel} onCreated={onCreated} onCancel={onCancel} onLimit={onLimit}/>;
    if (kind === "todo")
        return <TodoCreate preset={preset} initialName={initialName} onForm={onForm} leaveLabel={leaveLabel} onCreated={onCreated} onCancel={onCancel} onLimit={onLimit}/>;
    return <ToolCreate kind={kind} preset={preset} initialName={initialName} onForm={onForm} leaveLabel={leaveLabel} onCreated={onCreated} onCancel={onCancel} onLimit={onLimit}/>;
}

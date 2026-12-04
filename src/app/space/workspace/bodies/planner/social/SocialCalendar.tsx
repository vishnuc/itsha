"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { Item } from "../../../items.ts";
import type { ToolOptions } from "../../../tools.ts";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { finishedStage } from "../../../planner-format.ts";
import { Local_311e60ccb34c, type Local_0e42875736f9, type Local_5f6be95edb3d } from "../../../social-content.ts";
import { useTodoPrefs } from "../../../todo-prefs.ts";
import { Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import { ToolHeaderSearch, type ToolMoreItem } from "../../ToolMoreMenu.tsx";
import { printPlan } from "../print.ts";
import type { PlannerPageLayout } from "../types.ts";
import type { CollectionHeader } from "../collection.tsx";
import { MonthGrid, PlannerChip, PlannerHeader, WeekColumns, dayKeyOf, formatDueTime, formatPeriodTitle, fromYmd, groupByDay, isAnytime, isCurrentPeriod, moveDueAtToDay, startOfDay, stepAnchor, toDueAt, toYmd, type PlannerView } from "../core/index.ts";
import "../core/core.css";
import { MediaTypeIcon, PlatformIcon, mediaKindOf, platformName } from "./icons.tsx";
import { postPlatforms, stageDotColor } from "./helpers.ts";
import { PostDetailModal } from "./PostDetailModal.tsx";
import { PostFormModal } from "./PostFormModal.tsx";
import "./social.css";
const VIEW_STORAGE_KEY = "local_bb21638f84d4";
export type Local_c39efb48fdde = {
    mobileHeader?: boolean;
    onHeader?: (header: CollectionHeader | null) => void;
    tabbed: boolean;
    renderPage: PlannerPageLayout;
    toolId: string | null;
    lines: Item[];
    opts: ToolOptions;
    title: string;
    today: string;
    width: number;
    canEdit: boolean;
    draft: string;
    setDraft: (text: string) => void;
    add: (text: string, extra: Record<string, unknown>) => Promise<boolean>;
    onUpdate: (it: Item, patch: Record<string, unknown>) => Promise<boolean>;
    onRemove: (it: Item) => Promise<void>;
    sendRef: MutableRefObject<(() => Promise<boolean>) | null>;
};
export function Local_bab8caa3010d({ mobileHeader = false, onHeader, renderPage, toolId, lines, opts, title, today, width, canEdit, draft, add, onUpdate, onRemove, sendRef, }: Local_c39efb48fdde) {
    const { weekStart } = useTodoPrefs();
    const [view, setView] = useState<"month" | "week">(() => {
        try {
            return localStorage.getItem(VIEW_STORAGE_KEY) === "week" ? "week" : "month";
        }
        catch {
            return "month";
        }
    });
    const [anchor, setAnchor] = useState<Date>(() => fromYmd(today) ?? startOfDay(new Date()));
    const [selectedDay, setSelectedDay] = useState(today);
    const [networkFilter, setNetworkFilter] = useState<Local_5f6be95edb3d | "">("");
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [detailId, setDetailId] = useState<string | null>(null);
    const [formState, setFormState] = useState<{
        item: Item | null;
        day: string;
    } | null>(null);
    const sections = useMemo(() => (opts.sections?.length ? opts.sections : ["Idea", "Draft", "Scheduled", "Posted"]), [opts.sections]);
    const lastStage = useMemo(() => finishedStage({ ...opts, sections }, "content"), [opts, sections]);
    const switchView = (next: PlannerView) => {
        const v = next === "week" ? "week" : "month";
        setView(v);
        try {
            localStorage.setItem(VIEW_STORAGE_KEY, v);
        }
        catch { }
    };
    const usedNetworks = useMemo(() => {
        const set = new Set<Local_5f6be95edb3d>();
        for (const it of lines) {
            for (const p of postPlatforms(it))
                set.add(p);
        }
        return Local_311e60ccb34c.map((p) => p.id).filter((id) => set.has(id));
    }, [lines]);
    const activeFilter: Local_5f6be95edb3d | "" = networkFilter && usedNetworks.includes(networkFilter) ? networkFilter : "";
    const filtered = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();
        return lines.filter((it) => {
            if (activeFilter && !postPlatforms(it).includes(activeFilter))
                return false;
            if (needle) {
                const captions = Object.values(it.local_3e860f41a5ea?.posts ?? {}).map((p) => `${p?.title ?? ""} ${p?.caption ?? ""}`).join(" ");
                const hay = `${it.text} ${it.notes ?? ""} ${it.section ?? ""} ${captions}`.toLocaleLowerCase();
                if (!hay.includes(needle))
                    return false;
            }
            return true;
        });
    }, [lines, activeFilter, query]);
    const byDay = useMemo(() => groupByDay(filtered), [filtered]);
    const unscheduled = useMemo(() => filtered.filter((it) => !it.dueAt).sort((a, b) => a.position - b.position), [filtered]);
    const detailItem = detailId ? lines.find((it) => it.id === detailId) ?? null : null;
    const isCurrent = isCurrentPeriod(anchor, view, today, weekStart);
    const periodTitle = formatPeriodTitle(anchor, view, weekStart, false);
    const shortTitle = formatPeriodTitle(anchor, view, weekStart, true);
    const jumpToday = () => {
        setAnchor(fromYmd(today) ?? startOfDay(new Date()));
        setSelectedDay(today);
    };
    const openNewPost = (day = selectedDay || today) => {
        if (!canEdit)
            return;
        setDetailId(null);
        setFormState({ item: null, day });
    };
    const doPrint = () => {
        const monthPrefix = toYmd(anchor).slice(0, 7);
        const inPeriod = view === "month"
            ? filtered.filter((it) => !it.dueAt || dayKeyOf(it.dueAt).startsWith(monthPrefix))
            : filtered;
        printPlan(title, `${periodTitle}${activeFilter ? ` · ${platformName(activeFilter)}` : ""}`, inPeriod, opts.fields, (it) => (it.dueAt ? new Date(it.dueAt * 1000).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) : "Unscheduled"));
    };
    const latestPrint = useRef(doPrint);
    useLayoutEffect(() => { latestPrint.current = doPrint; });
    useEffect(() => {
        sendRef.current = async () => {
            const clean = draft.trim();
            if (!clean)
                return false;
            return add(clean, {
                at: toDueAt(selectedDay || today),
                section: sections[0],
                local_3e860f41a5ea: { platforms: [activeFilter || "general"] },
            });
        };
        return () => { sendRef.current = null; };
    }, [sendRef, draft, add, selectedDay, today, sections, activeFilter]);
    const usedNetKey = usedNetworks.join(",");
    useLayoutEffect(() => {
        if (!mobileHeader || !onHeader)
            return;
        const items: ToolMoreItem[] = [
            { label: "Search", icon: CHROME.search, onSelect: () => setSearchOpen(true) },
            {
                label: "View",
                submenu: (["month", "week"] as const).map((v) => ({
                    label: v === "month" ? "Month" : "Week",
                    checked: view === v,
                    onSelect: () => switchView(v),
                })),
            },
            ...(usedNetworks.length > 0 ? [{
                    label: activeFilter ? `Network: ${platformName(activeFilter)}` : "Network",
                    submenu: [
                        { label: "All networks", checked: activeFilter === "", onSelect: () => setNetworkFilter("") },
                        ...usedNetworks.map((p) => ({
                            label: platformName(p),
                            checked: activeFilter === p,
                            onSelect: () => setNetworkFilter(p),
                        }))
                    ],
                }] : []),
            ...(!isCurrent ? [{ label: "Jump to today", onSelect: jumpToday }] : []),
            { label: "Print this plan", icon: SK.doc, onSelect: () => latestPrint.current() }
        ];
        onHeader({
            items,
            search: searchOpen || !!query ? (<ToolHeaderSearch autoFocus={searchOpen} label="Search posts" value={query} onChange={setQuery} count={filtered.length} onClose={() => { setSearchOpen(false); setQuery(""); }}/>) : undefined,
        });
    }, [mobileHeader, onHeader, view, usedNetKey, activeFilter, isCurrent, searchOpen, query, filtered.length]);
    useEffect(() => () => onHeader?.(null), [onHeader]);
    const orderGroup = (it: Item) => (isAnytime(it.dueAt) ? "any" : String(it.dueAt ?? ""));
    const handleReorder = (it: Item, targetId: string, below: boolean) => {
        if (!canEdit)
            return;
        void onUpdate(it, below ? { after: targetId } : { before: targetId });
    };
    const handleMove = (it: Item, targetDay: string) => {
        if (!canEdit)
            return;
        const nextAt = moveDueAtToDay(it.dueAt, targetDay);
        void onUpdate(it, { at: nextAt });
    };
    const handleDuplicate = async (it: Item) => {
        if (!canEdit)
            return;
        let local_a4a45ac9e295: Local_0e42875736f9 | undefined;
        if (it.local_3e860f41a5ea) {
            const nextPosts: Local_0e42875736f9["posts"] = {};
            if (it.local_3e860f41a5ea.posts) {
                for (const [k, v] of Object.entries(it.local_3e860f41a5ea.posts)) {
                    if (!v)
                        continue;
                    const copy = { ...(v.caption ? { caption: v.caption } : {}), ...(v.title ? { title: v.title } : {}), ...(v.link ? { link: v.link } : {}) };
                    if (Object.keys(copy).length)
                        nextPosts[k as Local_5f6be95edb3d] = copy;
                }
            }
            local_a4a45ac9e295 = {
                platforms: [...it.local_3e860f41a5ea.platforms],
                ...(Object.keys(nextPosts).length ? { posts: nextPosts } : {}),
            };
        }
        await add(`${it.text} (copy)`, {
            at: it.dueAt,
            section: sections[0],
            ...(it.images?.length ? { images: it.images } : {}),
            ...(local_a4a45ac9e295 ? { local_3e860f41a5ea: local_a4a45ac9e295 } : {}),
        });
    };
    const renderPostChip = (it: Item, roomy: boolean, dragOpts?: {
        dragging: boolean;
        onPointerDown?: (e: React.PointerEvent) => void;
        consumeClick: () => boolean;
    }) => {
        const platforms = postPlatforms(it);
        const kind = mediaKindOf(it.images);
        const time = formatDueTime(it.dueAt);
        const stage = it.section && sections.includes(it.section) ? it.section : sections[0];
        const posted = it.done || (lastStage !== null && stage === lastStage);
        const visibleNets = platforms.slice(0, 3);
        const extraNets = platforms.length - visibleNets.length;
        const dotColor = stageDotColor(stage, sections);
        return (<PlannerChip roomy={roomy} done={posted} dragging={dragOpts?.dragging} dotColor={posted ? undefined : dotColor} title={it.text} time={time || undefined} tooltip={`${it.text}${time ? ` · ${time}` : ""} · ${platforms.map(platformName).join(", ")}`} leading={posted ? (<span className="sc-chip-checked" aria-label="Posted">
              <WIcon d={CHROME.check}/>
            </span>) : (<MediaTypeIcon kind={kind} size={roomy ? 14 : 12}/>)} trailing={<span className="sc-chip-nets" aria-hidden="true">
            {visibleNets.map((p) => <PlatformIcon key={p} platform={p} size={roomy ? 13 : 11}/>)}
            {extraNets > 0 && <em className="sc-chip-nets-more">+{extraNets}</em>}
          </span>} onPointerDown={dragOpts?.onPointerDown} onClick={() => {
                if (dragOpts?.consumeClick())
                    return;
                setDetailId(it.id);
            }}/>);
    };
    const compactHeader = mobileHeader || width < 540;
    return renderPage(<div className="pc sc">
      <PlannerHeader title={periodTitle} shortTitle={shortTitle} isCurrent={isCurrent} onToday={jumpToday} onPrev={() => setAnchor((a) => stepAnchor(a, view, -1))} onNext={() => setAnchor((a) => stepAnchor(a, view, 1))} prevLabel={view === "week" ? "Previous week" : "Previous month"} nextLabel={view === "week" ? "Next week" : "Next month"} view={view} views={["month", "week"]} onViewChange={switchView} compact={compactHeader} right={<div className="pc-header-acts">
            {usedNetworks.length > 0 && (<span className="ws-select sc-net-filter">
                <select aria-label="Filter by network" value={activeFilter} onChange={(e) => setNetworkFilter(e.target.value as Local_5f6be95edb3d | "")}>
                  <option value="">All networks</option>
                  {usedNetworks.map((p) => (<option key={p} value={p}>{platformName(p)}</option>))}
                </select>
                <WIcon d={CHROME.chevron}/>
              </span>)}
            <IconBtn icon={SK.doc} label="Print this plan" onClick={doPrint}/>
            {canEdit && (<Btn tone="primary" icon={SK.plus} onClick={() => openNewPost(selectedDay || today)}>
                New post
              </Btn>)}
          </div>} mobileRight={canEdit ? (<button type="button" className="pc-mobile-add" aria-label="New post" title="New post" onClick={() => openNewPost(selectedDay || today)}>
              <WIcon d={CHROME.plus}/>
            </button>) : undefined}/>

      <div className="pc-main">
        {view === "month" ? (<MonthGrid anchor={anchor} todayYmd={today} byDay={byDay} itemKey={(it) => it.id} itemLabel={(it) => it.text} itemDay={(it) => dayKeyOf(it.dueAt) || null} renderChip={(it, dragOpts) => renderPostChip(it, false, dragOpts)} renderAgendaItem={(it, dragOpts) => renderPostChip(it, true, dragOpts)} onReorder={handleReorder} orderGroup={orderGroup} renderCompactDot={(it) => {
                const stage = it.section && sections.includes(it.section) ? it.section : sections[0];
                const posted = it.done || (lastStage !== null && stage === lastStage);
                return (<i className={`pc-dot${posted ? " pc-dot-done" : ""}`} style={!posted ? { background: stageDotColor(stage, sections) ?? "var(--ws-primary)" } : undefined}/>);
            }} canEdit={canEdit} onAddOn={(day) => openNewPost(day)} onMove={handleMove} selectedDay={selectedDay} onSelectDay={setSelectedDay} emptyHint="Plan your first post — press + on any day" noun={["post", "posts"]} addLabel="New post" totalCount={lines.length}/>) : (<WeekColumns anchor={anchor} todayYmd={today} byDay={byDay} itemKey={(it) => it.id} itemLabel={(it) => it.text} itemDay={(it) => dayKeyOf(it.dueAt) || null} renderChip={(it, dragOpts) => renderPostChip(it, true, dragOpts)} canEdit={canEdit} onAddOn={(day) => openNewPost(day)} onMove={handleMove} emptyHint="Plan your first post — press + on any day" addLabel="New post" totalCount={lines.length}/>)}

        {unscheduled.length > 0 && (<details className="pc-unscheduled">
            <summary>
              <span>Unscheduled ideas</span>
              <span className="pc-unscheduled-count">{unscheduled.length}</span>
            </summary>
            <div className="pc-unscheduled-list">
              {unscheduled.map((it) => (<div key={it.id}>{renderPostChip(it, false)}</div>))}
            </div>
          </details>)}
      </div>

      
      {detailItem && (<PostDetailModal item={detailItem} toolId={toolId} sections={sections} lastStage={lastStage} canEdit={canEdit} onClose={() => setDetailId(null)} onEdit={() => {
                const target = detailItem;
                setDetailId(null);
                setFormState({ item: target, day: dayKeyOf(target.dueAt) || today });
            }} onDuplicate={() => void handleDuplicate(detailItem)} onRemove={() => void onRemove(detailItem)} onUpdate={(patch) => onUpdate(detailItem, patch)}/>)}

      
      {formState && (<PostFormModal item={formState.item} initialDay={formState.day} toolId={toolId} sections={sections} onClose={() => setFormState(null)} onSave={async (payload) => {
                if (formState.item) {
                    return onUpdate(formState.item, {
                        text: payload.text,
                        at: payload.at,
                        section: payload.section,
                        images: payload.images,
                        local_3e860f41a5ea: payload.local_3e860f41a5ea,
                    });
                }
                return add(payload.text, {
                    at: payload.at,
                    section: payload.section,
                    ...(payload.images.length ? { images: payload.images } : {}),
                    local_3e860f41a5ea: payload.local_3e860f41a5ea,
                });
            }}/>)}
    </div>, null, null);
}

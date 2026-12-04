"use client";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import { WIcon } from "./WIcon.tsx";
import { AppArt } from "./AppArt.tsx";
import { APP_LINE_SPRITE } from "./app-line.ts";
import { widgetArt } from "./widget-art.ts";
import { CHROME } from "./icons.ts";
import { byKey } from "./modules.ts";
import { widgetLabel, widgetIcon, useToolLabels } from "./tool-names.ts";
import type { FlatTab, LayoutNode } from "./tree.ts";
import type { MobileGroupTab } from "./mobile-layout-model.ts";
import { SpaceLayoutIcon } from "./SpaceLayoutIcon.tsx";
import "./mobile-live-layout.css";
import "./mobile-tabs.css";
import "./mobile-tabs-embedded.css";
import "./tab-art.css";
import { useSpaceReorder } from "./space-navigation.ts";
import { SpaceActionsMenu } from "./SpaceActionsMenu.tsx";
import { ShareTag } from "../../../local/adapters/unit_befc00792236243c.ts";
import { useDeckDragHover } from "./deck-drag-hover.ts";
import { getActiveSpaceDragPoint } from "./space-drag-hover.ts";
import { glideLine, glideMeasuredScroll, holdStrip, stripShift } from "./space-tab-line.ts";
import { placeTouchTip } from "./touch-tip.ts";
import { scheduleCoverage, cancelCoverage, wallpaperRect } from "./wallpaper-cover.ts";
import { isPublicView } from "./public/public-mode.ts";
const I = {
    chevL: "M15 6l-6 6 6 6",
    chevR: "M9 6l6 6-6 6",
};
function AddGlyph() {
    return <svg className="mt-add-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ fill: "none", stroke: "currentColor", strokeWidth: "var(--tw-bar-stroke)", strokeLinecap: "round", strokeLinejoin: "round" }}>
    <use href={`${APP_LINE_SPRITE}#l-add`} width="24" height="24"/>
  </svg>;
}
type GroupPane = {
    key: string;
    wkey?: string;
    x: number;
    y: number;
    width: number;
    height: number;
};
function groupPanes(node: LayoutNode, x: number, y: number, width: number, height: number): GroupPane[] {
    if (node.t === "w")
        return [{ key: node.uid, wkey: (node.tabs[node.active] ?? node.tabs[0])?.w,
                x: x + 1, y: y + 1, width: width - 2, height: height - 2 }];
    const weights = node.kids.map((_, i) => Number.isFinite(node.sizes[i]) && node.sizes[i] > 0 ? node.sizes[i] : 1);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let offset = 0;
    return node.kids.flatMap((kid, i) => {
        const share = weights[i] / total, row = node.dir === "row";
        const panes = groupPanes(kid, x + (row ? offset * width : 0), y + (row ? 0 : offset * height), width * (row ? share : 1), height * (row ? 1 : share));
        offset += share;
        return panes;
    });
}
function DockedGroupIcon({ layout }: {
    layout: LayoutNode;
}) {
    const panes = groupPanes(layout, 1, 1, 25, 25);
    const glyphSize = (pane: GroupPane) => Math.min(11, pane.width - 1, pane.height - 1);
    const dots = panes.length > 2 || panes.some(pane => glyphSize(pane) < 9);
    return <span className="mt-group-miniature">
    {panes.filter(pane => pane.width > 0 && pane.height > 0).map(pane => {
            const art = pane.wkey && widgetArt(pane.wkey);
            const size = dots ? Math.min(2.6, pane.width, pane.height) : glyphSize(pane);
            return <span key={pane.key} className="mt-group-pane" style={{
                    left: pane.x, top: pane.y, width: pane.width, height: pane.height,
                }}>
        <span className={dots ? "mt-group-dot" : "mt-group-glyph"} style={{ width: size, height: size }}>
          {!dots && (art ? <AppArt id={art} mode="glyph" className="mt-pane-art"/> :
                    <WIcon d={pane.wkey ? widgetIcon(pane.wkey, byKey(pane.wkey)?.icon) || CHROME.space : CHROME.space}/>)}
        </span>
      </span>;
        })}
  </span>;
}
function TabLayoutIcon({ tab, on = false, tabbed = false }: {
    tab: MobileGroupTab;
    on?: boolean;
    tabbed?: boolean;
}) {
    const member = tab.members[0] || tab;
    const art = widgetArt(member.w);
    return <span className="mt-layout-icon" data-layout-panels={tab.panelCount} aria-hidden="true">
    {tab.panelCount > 1
            ? tabbed ? <DockedGroupIcon layout={tab.layout}/> : <SpaceLayoutIcon state={{ layout: tab.layout, floats: [], mode: "tiled" }}/>
            : art ? <AppArt mode="glyph" id={art} className="tw-tab-art" solid={on}/> : <WIcon d={widgetIcon(member.w, byKey(member.w)?.icon) || CHROME.space}/>}
  </span>;
}
function DeckInsertionMarker({ beforeId, scrollerRef, orderKey, label }: {
    beforeId: string | null;
    scrollerRef: RefObject<HTMLDivElement | null>;
    orderKey: string;
    label?: string;
}) {
    const [box, setBox] = useState<{
        left: number;
        top: number;
        height: number;
        empty: boolean;
    } | null>(null);
    useLayoutEffect(() => {
        const scroller = scrollerRef.current, rail = scroller?.parentElement;
        if (!scroller || !rail)
            return;
        const measure = () => {
            const rows = Array.from(scroller.querySelectorAll<HTMLElement>("[data-deck-tab-id]"));
            const target = beforeId === null ? rows.at(-1) : rows.find(row => row.dataset.deckTabId === beforeId);
            if (beforeId !== null && !target) {
                setBox(null);
                return;
            }
            const bounds = scroller.getBoundingClientRect(), parent = rail.getBoundingClientRect();
            const style = getComputedStyle(scroller), gap = parseFloat(style.columnGap) || 0;
            const rect = target?.getBoundingClientRect();
            const x = rect ? (beforeId === null ? rect.right + gap / 2 : rect.left - gap / 2) : bounds.left + 5;
            if (x < bounds.left - 4 || x > bounds.right + 4 || bounds.height < 8) {
                setBox(null);
                return;
            }
            const next = {
                left: Math.max(bounds.left + 2, Math.min(x, bounds.right - 2)) - parent.left,
                top: bounds.top - parent.top + 4,
                height: bounds.height - 8,
                empty: !rows.length,
            };
            setBox(previous => previous && previous.left === next.left && previous.top === next.top && previous.height === next.height && previous.empty === next.empty ? previous : next);
        };
        let raf = 0;
        const schedule = () => {
            if (!raf)
                raf = requestAnimationFrame(() => { raf = 0; measure(); });
        };
        const observer = new ResizeObserver(schedule);
        observer.observe(scroller);
        for (const child of scroller.children)
            observer.observe(child);
        scroller.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule, { passive: true });
        measure();
        return () => { cancelAnimationFrame(raf); observer.disconnect(); scroller.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
    }, [beforeId, scrollerRef, orderKey]);
    return box && <span className="mt-deck-insertion" aria-hidden="true" style={{ left: box.left, top: box.top, height: box.height }}>
    {box.empty && label && <span className="mt-deck-drop-label">{label}</span>}
  </span>;
}
function DeckDragPreview({ tab, label, position, destination }: {
    tab: MobileGroupTab;
    label: string;
    position: {
        x: number;
        y: number;
        width: number;
        pointerType: string;
    };
    destination: string | null;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const hand = position.pointerType !== "mouse";
    useLayoutEffect(() => {
        if (hand)
            placeTouchTip(ref.current, position.x, position.y);
    }, [hand, position.x, position.y, label, destination]);
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0;
    const width = Math.min(260, position.width, Math.max(120, (viewport?.width ?? window.innerWidth) - 16));
    const right = left + (viewport?.width ?? window.innerWidth), bottom = top + (viewport?.height ?? window.innerHeight);
    const x = position.x + 16;
    return <div ref={ref} className="mt-deck-drag-preview" aria-hidden="true" style={hand ? { width, left: 0, top: 0 } : {
            width, left: Math.max(left + 8, Math.min(x, right - width - 8)),
            top: Math.max(top + 8, Math.min(position.y - 72, bottom - 64)),
        }}>
    <TabLayoutIcon tab={tab}/>
    <span className="mt-deck-drag-copy"><strong>{label}</strong><small>{destination ? `Release to move · ${destination}` : "Drag to reorder"}</small></span>
    <WIcon className="mt-deck-drag-grip" d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>
  </div>;
}
export function MobileTabs({ tabs, activeTid, menuOn, local_32b7a8c2140c, local_31e06f7d89fe, adding = false, onAdd, onAddPrepare, onAddRelease, onSelect, onMenu, embedded = false, shellActions = true, onReorder, onBeginPanelDrag, externalDrop, onPanelAppearance, onClosePanel, onDragSelect, }: {
    tabs: MobileGroupTab[];
    activeTid: string | null;
    menuOn: boolean;
    local_32b7a8c2140c: boolean;
    local_31e06f7d89fe: ReactNode;
    adding?: boolean;
    onAdd?: () => void;
    onAddPrepare?: () => void;
    onAddRelease?: () => void;
    onSelect: (t: FlatTab) => void;
    onMenu: () => void;
    embedded?: boolean;
    shellActions?: boolean;
    onReorder?: (groupId: string, beforeId: string | null) => void;
    onBeginPanelDrag?: (event: ReactPointerEvent<HTMLElement>, tab: MobileGroupTab) => void;
    externalDrop?: {
        beforeId: string | null;
        label: string;
    } | null;
    onPanelAppearance?: (tab: MobileGroupTab) => void;
    onClosePanel?: (tab: MobileGroupTab) => void;
    onDragSelect?: (tab: MobileGroupTab) => void;
}) {
    const labelVersion = useToolLabels();
    const barRef = useRef<HTMLElement | null>(null);
    const scrollerRef = useRef<HTMLDivElement | null>(null);
    const lineRef = useRef<HTMLSpanElement | null>(null);
    const linePlaced = useRef<string | null>(null);
    const pressRef = useRef<{
        tab: HTMLElement;
        id: number;
        x: number;
        y: number;
    } | null>(null);
    const clearPress = useCallback(() => {
        pressRef.current?.tab.removeAttribute("data-tab-pressed");
        pressRef.current = null;
    }, []);
    useLayoutEffect(() => {
        const bar = barRef.current;
        if (!bar || embedded)
            return;
        const down = (event: PointerEvent) => {
            clearPress();
            bar.toggleAttribute("data-mt-touch", event.pointerType !== "mouse");
            if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element))
                return;
            const button = event.target.closest<HTMLElement>("button.mt-tab, .mt-empty-add, .mt-add");
            const tab = button?.closest<HTMLElement>(".mt-tab, .mt-empty-add, .mt-add");
            if (!tab || !bar.contains(tab))
                return;
            pressRef.current = { tab, id: event.pointerId, x: event.clientX, y: event.clientY };
            tab.setAttribute("data-tab-pressed", "");
        };
        const move = (event: PointerEvent) => {
            if (event.pointerType === "mouse")
                bar.removeAttribute("data-mt-touch");
            const press = pressRef.current;
            if (!press || event.pointerId !== press.id)
                return;
            const box = press.tab.getBoundingClientRect();
            if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10 ||
                event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
                clearPress();
        };
        const up = (event: PointerEvent) => {
            if (event.pointerId === pressRef.current?.id)
                clearPress();
        };
        bar.addEventListener("pointerdown", down, true);
        document.addEventListener("pointermove", move, true);
        document.addEventListener("pointerup", up, true);
        document.addEventListener("pointercancel", up, true);
        document.addEventListener("lostpointercapture", up, true);
        document.addEventListener("visibilitychange", clearPress);
        window.addEventListener("blur", clearPress);
        return () => {
            clearPress();
            bar.removeEventListener("pointerdown", down, true);
            document.removeEventListener("pointermove", move, true);
            document.removeEventListener("pointerup", up, true);
            document.removeEventListener("pointercancel", up, true);
            document.removeEventListener("lostpointercapture", up, true);
            document.removeEventListener("visibilitychange", clearPress);
            window.removeEventListener("blur", clearPress);
        };
    }, [embedded, clearPress]);
    useLayoutEffect(clearPress, [activeTid, menuOn, local_32b7a8c2140c, adding, embedded, clearPress]);
    const [over, setOver] = useState(false);
    const [atStart, setAtStart] = useState(true);
    const [atEnd, setAtEnd] = useState(false);
    const groupIds = tabs.map(tab => tab.groupId);
    const deckDrag = useSpaceReorder({
        ids: groupIds, axis: "x", disabled: isPublicView() || !embedded || !onReorder || !!onBeginPanelDrag || !!externalDrop,
        onMove: (id, targetId) => {
            const from = groupIds.indexOf(id), to = groupIds.indexOf(targetId);
            if (from < 0 || to < 0 || from === to)
                return;
            onReorder?.(id, to > from ? groupIds[to + 1] ?? null : targetId);
        },
    });
    useDeckDragHover({
        root: barRef, ids: groupIds, activeId: tabs.find(tab => tab.tid === activeTid)?.groupId ?? null,
        disabled: isPublicView() || !!deckDrag.draggingId || !!externalDrop,
        onSelect: onDragSelect ? id => {
            const tab = tabs.find(item => item.groupId === id);
            if (tab)
                onDragSelect(tab);
        } : undefined,
    });
    const draggingTab = embedded ? tabs.find(tab => tab.groupId === deckDrag.draggingId) : undefined;
    const internalDrop = deckDrag.overId && deckDrag.dropSide ? {
        beforeId: deckDrag.dropSide === "before" ? deckDrag.overId : groupIds[groupIds.indexOf(deckDrag.overId) + 1] ?? null,
    } : null;
    const insertion = embedded ? externalDrop ?? internalDrop : null;
    const remainingIds = groupIds.filter(id => id !== deckDrag.draggingId);
    const destination = internalDrop ? `${internalDrop.beforeId === null ? remainingIds.length + 1 : remainingIds.indexOf(internalDrop.beforeId) + 1} of ${tabs.length}` : null;
    const dragLabel = draggingTab ? `${widgetLabel(draggingTab.w, byKey(draggingTab.w)?.name || draggingTab.w, draggingTab.tid)}${draggingTab.dup ? ` ${draggingTab.dup}` : ""}${draggingTab.panelCount > 1 ? ` +${draggingTab.panelCount - 1}` : ""}` : "";
    const previewHost = draggingTab ? barRef.current?.closest<HTMLElement>(".tw") : null;
    const deckInteraction = useRef(false);
    deckInteraction.current = !!deckDrag.draggingId || !!externalDrop;
    useLayoutEffect(() => {
        if (embedded)
            return;
        const bar = barRef.current;
        const shell = bar?.closest<HTMLElement>(".tw");
        if (!bar || !shell)
            return;
        const sync = () => {
            const value = `${wallpaperRect(shell).bottom - wallpaperRect(bar).top}px`;
            return () => {
                if (shell.style.getPropertyValue("--tw-mobile-tabs-height") !== value)
                    shell.style.setProperty("--tw-mobile-tabs-height", value);
            };
        };
        const observer = new ResizeObserver(() => scheduleCoverage(sync, true));
        observer.observe(bar);
        scheduleCoverage(sync);
        return () => { cancelCoverage(sync); observer.disconnect(); shell.style.removeProperty("--tw-mobile-tabs-height"); };
    }, [embedded]);
    useLayoutEffect(() => {
        if (embedded)
            return;
        const bar = barRef.current;
        const shell = bar?.closest<HTMLElement>(".tw");
        if (!bar || !shell)
            return;
        const root = document.documentElement;
        const hidden = () => !!shell.querySelector(':scope > .workspace-drawer-frame[data-open="true"]:not([data-drawer-kind="picker"])');
        let clearance = 0, covered = hidden(), written = "";
        const write = () => {
            const value = covered || clearance <= 0 ? "" : `${clearance}px`;
            if (value === written)
                return;
            written = value;
            if (value)
                root.style.setProperty("--itsha-bottom-chrome", value);
            else
                root.style.removeProperty("--itsha-bottom-chrome");
        };
        const sync = () => {
            const box = wallpaperRect(bar);
            const next = box.height ? root.clientHeight - box.top : 0;
            return () => { clearance = next; write(); };
        };
        const schedule = () => scheduleCoverage(sync, true);
        const cover = () => { covered = hidden(); write(); };
        const sizes = new ResizeObserver(schedule);
        sizes.observe(bar);
        sizes.observe(shell);
        const flags = new MutationObserver(records => {
            if (records.some(r => (r.target as Element).matches(".workspace-drawer-frame") && (r.target as Element).parentElement === shell))
                cover();
        });
        flags.observe(shell, { subtree: true, attributes: true, attributeFilter: ["data-open"] });
        const mounts = new MutationObserver(cover);
        mounts.observe(shell, { childList: true });
        scheduleCoverage(sync);
        return () => {
            cancelCoverage(sync);
            sizes.disconnect();
            flags.disconnect();
            mounts.disconnect();
            root.style.removeProperty("--itsha-bottom-chrome");
        };
    }, [embedded]);
    const selection = useRef({ activeTid, menuOn, local_32b7a8c2140c, adding, embedded });
    const centrePending = useRef(true);
    selection.current = { activeTid, menuOn, local_32b7a8c2140c, adding, embedded };
    const measure = useCallback(() => {
        const el = scrollerRef.current;
        if (!el)
            return;
        const line = lineRef.current, chosen = selection.current;
        const width = el.clientWidth, max = el.scrollWidth - width, left = el.scrollLeft;
        const style = getComputedStyle(el), arrowPadding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const on = line ? el.querySelector<HTMLElement>(":scope > .mt-tab.on") : null;
        const tid = on?.dataset.mtid ?? "", onLeft = on?.offsetLeft ?? 0, onWidth = on?.offsetWidth ?? 0;
        const transform = line && on ? `translateX(${onLeft + (onWidth - line.offsetWidth) / 2}px)` : "";
        const slide = !!line && !!on && linePlaced.current !== null && linePlaced.current !== tid && line.hasAttribute("data-on");
        const from = slide && line ? getComputedStyle(line).transform : undefined;
        let center = left, rest = 0;
        if (centrePending.current && chosen.activeTid && !deckInteraction.current && !getActiveSpaceDragPoint() &&
            (chosen.embedded || !chosen.menuOn && !chosen.local_32b7a8c2140c && !chosen.adding) && max > 1) {
            const tab = el.querySelector<HTMLElement>(`[data-mtid="${CSS.escape(chosen.activeTid)}"]`);
            if (tab)
                center = Math.round(Math.max(0, Math.min((tab === on ? onLeft : tab.offsetLeft) - (width - (tab === on ? onWidth : tab.offsetWidth)) / 2, max)));
            if (Math.abs(center - left) > 1)
                rest = stripShift(el, false);
        }
        centrePending.current = false;
        return () => {
            if (!el.isConnected)
                return;
            if (line) {
                if (!on) {
                    line.getAnimations().forEach(a => a.cancel());
                    line.removeAttribute("data-on");
                    linePlaced.current = null;
                }
                else {
                    linePlaced.current = tid;
                    if (!line.hasAttribute("data-on"))
                        line.setAttribute("data-on", "");
                    if (line.style.transform !== transform) {
                        if (slide)
                            glideLine(line, transform, undefined, from);
                        else {
                            line.getAnimations().forEach(a => a.cancel());
                            line.style.transform = transform;
                        }
                    }
                }
            }
            if (Math.abs(center - left) > 1)
                glideMeasuredScroll(el, false, center, left, rest);
            clearPress();
            setOver(max > arrowPadding + 1);
            setAtStart(center <= 1);
            setAtEnd(max - center <= 1);
        };
    }, [clearPress]);
    useLayoutEffect(() => {
        const el = scrollerRef.current;
        if (!el)
            return;
        const schedule = () => scheduleCoverage(measure);
        const ro = new ResizeObserver(() => scheduleCoverage(measure, true));
        ro.observe(el);
        for (const child of el.children)
            ro.observe(child);
        const mutations = new MutationObserver(schedule);
        mutations.observe(el, { childList: true, characterData: true, subtree: true });
        const takeOver = () => { centrePending.current = false; holdStrip(el, false); };
        el.addEventListener("wheel", takeOver, { passive: true });
        el.addEventListener("touchstart", takeOver, { passive: true });
        el.addEventListener("pointerdown", takeOver, { passive: true });
        el.addEventListener("scroll", schedule, { passive: true });
        document.fonts.addEventListener("loadingdone", schedule);
        let disposed = false;
        void document.fonts.ready.then(() => {
            if (!disposed)
                schedule();
        });
        schedule();
        return () => {
            disposed = true;
            cancelCoverage(measure);
            lineRef.current?.getAnimations().forEach(a => a.cancel());
            takeOver();
            ro.disconnect();
            mutations.disconnect();
            el.removeEventListener("wheel", takeOver);
            el.removeEventListener("touchstart", takeOver);
            el.removeEventListener("pointerdown", takeOver);
            el.removeEventListener("scroll", schedule);
            document.fonts.removeEventListener("loadingdone", schedule);
        };
    }, [measure, tabs, embedded, labelVersion]);
    useLayoutEffect(() => {
        centrePending.current = true;
        scheduleCoverage(measure);
    }, [measure, activeTid, menuOn, local_32b7a8c2140c, adding, tabs, over]);
    const nudge = (dir: number) => {
        const el = scrollerRef.current;
        if (!el)
            return;
        el.scrollBy({ left: dir * Math.max(140, el.clientWidth * 0.66), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    return (<nav ref={barRef} data-deck-strip={embedded || undefined} data-single-tab={!embedded && tabs.length === 1 || undefined} className={`mt${embedded ? " mt-embedded" : ""}${over ? " over" : ""}${deckDrag.draggingId ? " mt-deck-dragging" : ""}`} aria-label={embedded ? "Space apps" : "Open apps"} style={embedded ? undefined : { "--mt-tabs": tabs.length } as CSSProperties}>
      <div className="mt-rail">
        
        <div className="mt-scroll" role={tabs.length ? "tablist" : undefined} aria-label={tabs.length ? "Apps" : undefined} ref={scrollerRef} data-deck-scroll={embedded || undefined} data-space-order-list={embedded || undefined} data-at-start={atStart || undefined} data-at-end={atEnd || undefined}>
          {tabs.map((t) => {
            const m = byKey(t.w);
            const on = t.tid === activeTid && (embedded || (!menuOn && !local_32b7a8c2140c && !adding));
            const name = `${widgetLabel(t.w, m?.name || t.w, t.tid)}${t.dup ? ` ${t.dup}` : ""}`;
            const label = t.panelCount > 1 ? `${name} +${t.panelCount - 1}` : name;
            const panelNames = t.members.map(member => `${widgetLabel(member.w, byKey(member.w)?.name || member.w, member.tid)}${member.dup ? ` ${member.dup}` : ""}`);
            const accessibleName = t.panelCount > 1 ? `${embedded ? label : name}, ${embedded ? "" : "group of "}${t.panelCount} panels: ${panelNames.join(", ")}` : name;
            const tabButton = (<button type="button" key={t.groupId} className={embedded ? "mt-deck-select" : `mt-tab${on ? " on" : ""}`} data-mtid={!embedded ? t.tid : undefined} data-mobile-tab={!embedded ? t.groupId : undefined} data-deck-tab-id={!embedded ? t.groupId : undefined} data-deck-reorder={!isPublicView() && embedded && !!onReorder || undefined} data-panel-count={!embedded ? t.panelCount : undefined} role="tab" aria-selected={on} aria-keyshortcuts={!isPublicView() && embedded && onReorder ? "Alt+ArrowLeft Alt+ArrowRight" : undefined} aria-label={accessibleName} title={accessibleName} draggable={false} {...(!isPublicView() && embedded && onBeginPanelDrag
                ? { onPointerDown: (event: ReactPointerEvent<HTMLElement>) => onBeginPanelDrag(event, t) }
                : !isPublicView() && embedded && onReorder ? deckDrag.bind(t.groupId) : {})} onKeyDown={event => {
                    if (isPublicView() || !embedded || !onReorder || !event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight"))
                        return;
                    event.preventDefault();
                    const index = groupIds.indexOf(t.groupId);
                    if (event.key === "ArrowLeft" && index > 0)
                        onReorder(t.groupId, groupIds[index - 1]);
                    if (event.key === "ArrowRight" && index < groupIds.length - 1)
                        onReorder(t.groupId, groupIds[index + 2] ?? null);
                }} onClick={() => onSelect(t)}>
                <span className="mt-tab-content">
                  <span className="mt-icon-wrap">
                    <TabLayoutIcon tab={t} on={on && !embedded} tabbed={!embedded}/>
                  </span>
                  <span className="mt-copy">
                    <span className="mt-lbl">{name}</span>
                    {embedded && t.panelCount > 1 && <span className="mt-count" aria-hidden="true">+{t.panelCount - 1}</span>}
                  </span>
                </span>
              </button>);
            if (!embedded)
                return tabButton;
            return <div key={t.groupId} role="presentation" className={`mt-tab mt-deck-tab${on ? " on" : ""}${deckDrag.draggingId === t.groupId ? " mt-deck-source" : ""}`} data-mtid={t.tid} data-mobile-tab={t.groupId} data-deck-tab-id={t.groupId} data-space-order-id={t.groupId} data-panel-count={t.panelCount}>
              {tabButton}
              {!isPublicView() && <ShareTag tid={t.tid} wkey={t.w}/>}
              {!isPublicView() && (onPanelAppearance || onClosePanel) && <SpaceActionsMenu name={accessibleName} tabbed={false} navbarPosition="bottom" triggerClassName="mt-deck-more" disabled={!!deckDrag.draggingId || !!externalDrop}>
                {onPanelAppearance && <button type="button" role="menuitem" onClick={() => onPanelAppearance(t)}><WIcon d={CHROME.appearance}/><span>Panel appearance</span></button>}
                {onClosePanel && <button type="button" role="menuitem" onClick={() => onClosePanel(t)}><WIcon d={CHROME.close}/><span>Close</span></button>}
              </SpaceActionsMenu>}
            </div>;
        })}
          {!embedded && tabs.length > 0 && <span ref={lineRef} className="mt-line" aria-hidden="true"/>}
          {!tabs.length && (!isPublicView() && !embedded && onAdd ? <button type="button" className="mt-empty-add" aria-label="Add app" aria-expanded={adding} data-nav-tooltip="Add your first app" onPointerEnter={onAddPrepare} onPointerLeave={onAddRelease} onPointerDown={onAddPrepare} onFocus={onAddPrepare} onBlur={onAddRelease} onClick={onAdd}>
            <AddGlyph />
          </button> : <span className="mt-none"><WIcon d={CHROME.space}/>Empty space</span>)}
        </div>

        {insertion && <DeckInsertionMarker beforeId={insertion.beforeId} scrollerRef={scrollerRef} orderKey={JSON.stringify(groupIds)} label={externalDrop?.label}/>}

        
        {over && (<>
            
            <button type="button" className="mt-arw l" aria-label="Scroll tabs left" disabled={atStart} onClick={() => nudge(-1)}>
              <WIcon d={I.chevL}/>
            </button>
            <button type="button" className="mt-arw r" aria-label="Scroll tabs right" disabled={atEnd} onClick={() => nudge(1)}>
              <WIcon d={I.chevR}/>
            </button>
          </>)}
      </div>

      
      {!isPublicView() && !embedded && onAdd && tabs.length > 0 && <button type="button" className="mt-add" aria-label="Add app" aria-expanded={adding} data-nav-tooltip="Add app" onPointerEnter={onAddPrepare} onPointerLeave={onAddRelease} onPointerDown={onAddPrepare} onFocus={onAddPrepare} onBlur={onAddRelease} onClick={onAdd}>
        <AddGlyph />
      </button>}

      {previewHost && draggingTab && deckDrag.preview && createPortal(<DeckDragPreview tab={draggingTab} label={dragLabel} position={deckDrag.preview} destination={destination}/>, previewHost)}

      
      {!isPublicView() && !embedded && shellActions && <div className="mt-actions">
        {local_31e06f7d89fe}
        <button type="button" className={`mt-tab mt-menu${menuOn ? " on" : ""}`} aria-pressed={menuOn} aria-label={menuOn ? "Close menu" : "Menu"} data-nav-tooltip={menuOn ? "Close menu" : "Spaces, apps and settings"} onClick={onMenu}>
          <span className="mt-action-icon"><WIcon d={menuOn ? CHROME.close : CHROME.menu} className="mt-ic"/></span>
          <span className="mt-lbl">{menuOn ? "Close" : "Menu"}</span>
        </button>
      </div>}
    </nav>);
}

"use client";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { createPortal, flushSync } from "react-dom";
import { CLOSE, GRIP, MobileLayoutPreview, MobileLayoutWire, compact, panelName, previewTile } from "./MobileLayoutPreview.tsx";
import { MOBILE_PANEL_GAP } from "./MobileLayoutDividers.tsx";
import { MOBILE_GROUP_MAX_PANELS, type MobileGroup } from "./mobile-layout-memory.ts";
import { seedMobileGroup } from "./mobile-layout-model.ts";
import { OPEN_GROW, openRow, tabOrderMoveZones, tabOrderZoneAt, tabOrderZones, type Box, type Edge, type OpenRow, type TabOrderCard, type TabOrderZone } from "./mobile-layout-zones.ts";
import type { MobileLayoutState } from "./useMobileLayout.ts";
import { flattenTabs, removeByUid, splitAt, type FlatTab, type LayoutNode } from "./tree.ts";
import { ZoneMap, type ZoneMapData } from "./ZoneMap.tsx";
import { WIcon } from "./WIcon.tsx";
import { CHROME } from "./icons.ts";
import { isSharedSpace } from "./space-access.ts";
import { subscribeBoard } from "./board-signal.ts";
import { useToolLabels } from "./tool-names.ts";
import { openPanelAppearance } from "./widget-context.tsx";
import { placeTouchTip } from "./touch-tip.ts";
import "./mobile-layout-preview.css";
type Proposal = {
    groups: MobileGroup[];
    groupId?: string;
    layout?: LayoutNode;
    gap?: number;
    message: string;
};
type Open = OpenRow & {
    id: string;
    at: number;
};
type Lift = {
    tab: FlatTab;
    source: MobileGroup;
    baseline: MobileGroup[];
    remaining: MobileGroup[];
    group?: MobileGroup;
    pointerId?: number;
    pressOrigin?: {
        x: number;
        y: number;
    };
    newId: string;
    arrangement: string;
    pointerType?: string;
    cards: TabOrderCard[];
    zones: TabOrderZone[];
    width: number;
    height: number;
    row: number;
    zone: TabOrderZone | null;
    open: Open | null;
    hover: {
        id: string;
        since: number;
        fromAbove: boolean;
    } | null;
    results: Map<TabOrderZone, Proposal | null>;
};
type Aim = {
    zone: TabOrderZone | null;
    next: Proposal | null;
    label: string;
    map: ZoneMapData | null;
    open: Open | null;
};
const PREVIEW_ROW = 48;
const SPLIT_HOVER_MS = 500;
const seed = seedMobileGroup;
const members = (group: MobileGroup) => flattenTabs(group.layout);
function previewRows(node: LayoutNode): number {
    if (node.t === "w")
        return 1;
    const rows = node.kids.map(previewRows);
    return node.dir === "row" ? Math.max(1, ...rows) : rows.reduce((sum, n) => sum + n, 0);
}
function accessSurfaceHeight(node: LayoutNode): number {
    if (node.t === "w")
        return 46;
    const heights = node.kids.map(accessSurfaceHeight);
    if (node.dir === "row")
        return Math.max(...heights);
    const total = node.sizes.reduce((sum, size) => sum + size, 0) || node.kids.length;
    return MOBILE_PANEL_GAP * (node.kids.length - 1) + Math.max(...heights.map((height, i) => height * total / Math.max(1, node.sizes[i] ?? total / node.kids.length)));
}
function equalizeInsertion(node: LayoutNode, incomingUid: string): LayoutNode {
    if (node.t === "w")
        return node;
    const kids = node.kids.map(k => equalizeInsertion(k, incomingUid));
    return { ...node, kids, sizes: kids.some(k => k.uid === incomingUid) ? kids.map(() => 100 / kids.length) : node.sizes };
}
function extract(groups: MobileGroup[], tab: FlatTab): MobileGroup[] {
    return groups.flatMap(group => {
        const source = members(group).find(t => t.tid === tab.tid);
        if (!source)
            return [group];
        const layout = compact(removeByUid(group.layout, source.panelUid));
        if (!layout)
            return [];
        const remaining = flattenTabs(layout);
        return [{ ...group, layout, labelTid: remaining.some(t => t.tid === group.labelTid) ? group.labelTid : remaining[0].tid }];
    });
}
function shapeOf(node: LayoutNode): string {
    if (node.t === "w")
        return node.tabs.map(t => t.tid).join("+");
    const kids: LayoutNode[] = [];
    const add = (kid: LayoutNode) => {
        if (kid.t === "s" && kid.dir === node.dir)
            kid.kids.forEach(add);
        else
            kids.push(kid);
    };
    node.kids.forEach(add);
    return `${node.dir}(${kids.map(shapeOf).join(",")})`;
}
const arrangement = (groups: MobileGroup[]) => groups.map(g => `${g.id}=${shapeOf(g.layout)}`).join("|");
const SIDE = { left: "Left of", right: "Right of", top: "Above", bottom: "Below" };
const EDGE_LABEL = { left: "Left", right: "Right", top: "Above", bottom: "Below" };
const WHOLE = { left: "Along the left of this tab", right: "Along the right of this tab",
    top: "Across the top of this tab", bottom: "Across the bottom of this tab" };
export function MobileLayoutEditor({ tabs, open, mobileLayout, onSelect, onRemove, onClose }: {
    tabs: FlatTab[];
    open: boolean;
    mobileLayout: MobileLayoutState;
    onSelect: (tab: FlatTab) => void;
    onRemove?: (tab: FlatTab) => void;
    onClose: () => void;
}) {
    useToolLabels();
    const shared = useSyncExternalStore(subscribeBoard, isSharedSpace, () => false);
    const { groups, saveFailed, canUndo, onChange, onUndo } = mobileLayout;
    const [lifted, setLifted] = useState<Lift | null>(null);
    const [aimed, setAimed] = useState<Aim | null>(null);
    const [countdown, setCountdown] = useState<{
        id: string;
        tenths: number;
    } | null>(null);
    const [status, setStatus] = useState("");
    const [point, setPoint] = useState({ x: 0, y: 0 });
    const [tooltipTheme, setTooltipTheme] = useState<CSSProperties>({});
    const root = useRef<HTMLElement>(null), board = useRef<HTMLDivElement>(null), lift = useRef<Lift | null>(null);
    const tipRef = useRef<HTMLSpanElement>(null);
    const pointer = useRef({ x: 0, y: 0 }), frame = useRef<number | null>(null);
    const [keyboardTarget, setKeyboardTarget] = useState("");
    const [keyboardEdge, setKeyboardEdge] = useState<Edge>("right");
    const groupTitle = (group: MobileGroup) => {
        const stored = members(group).find(t => t.tid === group.labelTid) ?? members(group)[0];
        return tabs.find(t => t.tid === stored.tid) || stored;
    };
    const groupName = (group: MobileGroup) => {
        const n = members(group).length;
        return panelName(groupTitle(group)) + (n > 1 ? ` +${n - 1}` : "");
    };
    useEffect(() => {
        if (lifted && lifted.pointerId === undefined)
            root.current?.querySelector<HTMLSelectElement>(".mlp-keyboard select")?.focus({ preventScroll: true });
    }, [lifted]);
    function stopScroll() {
        if (frame.current !== null)
            cancelAnimationFrame(frame.current);
        frame.current = null;
    }
    function cancel() {
        stopScroll();
        lift.current = null;
        setLifted(null);
        setAimed(null);
        setCountdown(null);
        setStatus("");
    }
    useEffect(() => {
        const stop = () => {
            if (frame.current !== null)
                cancelAnimationFrame(frame.current);
            frame.current = null;
            lift.current = null;
            setLifted(null);
            setAimed(null);
            setCountdown(null);
            setStatus("");
        };
        const escape = (e: KeyboardEvent) => {
            if (e.key === "Escape")
                stop();
        };
        window.addEventListener("keydown", escape);
        window.addEventListener("blur", stop);
        window.addEventListener("resize", stop);
        return () => {
            window.removeEventListener("keydown", escape);
            window.removeEventListener("blur", stop);
            window.removeEventListener("resize", stop);
            stop();
        };
    }, [open, tabs, groups]);
    const remember = onChange;
    function begin(tab: FlatTab, pointerId?: number, whole?: MobileGroup, pointerType?: string) {
        const source = whole ?? groups.find(g => members(g).some(t => t.tid === tab.tid));
        if (!source || lift.current)
            return;
        const f: Lift = { tab, source, group: whole, baseline: groups, pointerId, pointerType, arrangement: arrangement(groups),
            remaining: whole ? groups.filter(g => g.id !== whole.id) : extract(groups, tab),
            newId: whole || members(source).length === 1 ? source.id : `mobile-tab-${crypto.randomUUID()}`,
            cards: [], zones: [], width: 0, height: 0, row: PREVIEW_ROW, zone: null, open: null, hover: null, results: new Map() };
        lift.current = f;
        flushSync(() => { setLifted(f); setAimed(null); });
        const el = board.current;
        if (!el) {
            cancel();
            return;
        }
        const origin = el.getBoundingClientRect();
        const box = (node: Element): Box => { const r = node.getBoundingClientRect(); return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height }; };
        for (const card of el.querySelectorAll<HTMLElement>("[data-mobile-group]")) {
            const id = card.dataset.mobileGroup!, surface = card.querySelector(".mlp-surface");
            const base = f.baseline.find(g => g.id === id), rest = f.remaining.find(g => g.id === id);
            if (!surface || !base)
                continue;
            const s = box(surface), single = members(base).length === 1;
            if (!single)
                f.row = s.h / previewRows(base.layout);
            f.cards.push({ id, card: box(card), surface: s, single,
                layout: rest?.layout ?? null, full: !!rest && members(rest).length >= MOBILE_GROUP_MAX_PANELS });
        }
        const end = el.querySelector(".mlp-gap.last")?.getBoundingClientRect();
        f.width = origin.width;
        f.height = end ? end.bottom - origin.top : origin.height;
        f.zones = whole ? tabOrderMoveZones(f.cards, f.width, f.height) : tabOrderZones(f.cards, f.width, f.height, MOBILE_PANEL_GAP);
        setKeyboardTarget(groups.find(g => g.id !== source.id)?.id || "new");
        setStatus(whole ? `${groupName(whole)} lifted. Drop where the tab should go.`
            : `${panelName(tab)} lifted. Drop between tabs to reorder, or hold over a tab to combine.`);
        const style = root.current && getComputedStyle(root.current);
        const shell = root.current?.closest(".tw");
        const solid = shell ? getComputedStyle(shell).getPropertyValue("--g-tint").trim() : "";
        if (style)
            setTooltipTheme({ "--mlp-tip-fill": solid || style.getPropertyValue("--ws-elev"), fontFamily: style.fontFamily,
                "--ws-font-scale": style.getPropertyValue("--ws-font-scale") || "1" } as CSSProperties);
        return f;
    }
    function grab(e: PointerEvent<HTMLButtonElement>, tab: FlatTab, whole?: MobileGroup) {
        if (!open || !e.isPrimary || e.button !== 0 || lift.current)
            return;
        e.preventDefault();
        const f = begin(tab, e.pointerId, whole, e.pointerType);
        if (!f)
            return;
        f.pressOrigin = { x: e.clientX, y: e.clientY };
        pointer.current = { x: e.clientX, y: e.clientY };
        setPoint(pointer.current);
        try {
            root.current?.setPointerCapture(e.pointerId);
        }
        catch {
            cancel();
        }
    }
    function newTab(f: Lift, index: number): Proposal {
        const before = new Set(f.baseline.slice(0, index).map(g => g.id));
        const at = f.remaining.filter(g => before.has(g.id)).length;
        const next = [...f.remaining];
        next.splice(at, 0, f.group ?? { id: f.newId, labelTid: f.tab.tid, layout: previewTile(f.tab) });
        return { groups: next, gap: index,
            message: f.group || members(f.source).length === 1 ? `Move to position ${at + 1}` : `New tab at position ${at + 1}` };
    }
    function split(f: Lift, id: string, target: string, edge: Edge): Proposal | null {
        const group = f.remaining.find(g => g.id === id);
        if (!group || members(group).length >= MOBILE_GROUP_MAX_PANELS)
            return null;
        const ids = new Set<string>();
        const visit = (n: LayoutNode) => {
            ids.add(n.uid);
            if (n.t === "s")
                n.kids.forEach(visit);
        };
        visit(group.layout);
        if (target !== "root" && !ids.has(target))
            return null;
        const incoming = previewTile(f.tab);
        const layout = equalizeInsertion(splitAt(group.layout, target === "root" ? group.layout.uid : target, edge, incoming), incoming.uid);
        const panels = members(group), beside = panels.find(t => t.panelUid === target) ?? (panels.length === 1 ? panels[0] : null);
        const where = beside ? `${SIDE[edge]} ${panelName(tabs.find(t => t.tid === beside.tid) || beside)}` : WHOLE[edge];
        return { groupId: id, layout, groups: f.remaining.map(g => g.id === id ? { ...g, layout } : g),
            message: `${where} · ${flattenTabs(layout).length}/4 panels` };
    }
    function outcome(f: Lift, zone: TabOrderZone): Proposal | null {
        if (f.results.has(zone))
            return f.results.get(zone)!;
        const act = zone.act;
        const next = act.kind === "gap" ? newTab(f, act.index) : act.kind === "split" ? split(f, act.group, act.target, act.edge) : null;
        f.results.set(zone, next);
        return next;
    }
    const settled = (f: Lift, zone: TabOrderZone) => { const next = outcome(f, zone); return !next || arrangement(next.groups) === f.arrangement; };
    function neededHeight(f: Lift, card: TabOrderCard): number {
        let h = card.surface.h;
        for (const z of f.zones) {
            const next = z.card === card.id && z.act.kind === "split" ? outcome(f, z) : null;
            if (next?.layout)
                h = Math.max(h, previewRows(next.layout) * f.row);
        }
        return h;
    }
    function aim(x: number, y: number) {
        const f = lift.current, el = board.current;
        if (!f || !el)
            return;
        pointer.current = { x, y };
        setPoint(previous => previous.x === x && previous.y === y ? previous : { x, y });
        const sheet = (el.closest(".ms") ?? el.closest(".ms-inner"))?.getBoundingClientRect();
        const origin = el.getBoundingClientRect();
        const localX = Math.max(0, Math.min(f.width, x - origin.left)), localY = y - origin.top;
        const before = f.zone, wasOpen = f.open, wasHover = f.hover;
        const held = (list: TabOrderZone[]) => before && list.includes(before) ? before : null;
        const within = (o: Open) => Math.max(o.rect.y, Math.min(o.rect.y + o.rect.h - .5, localY));
        let zone: TabOrderZone | null = null;
        if (sheet && (x < sheet.left || x > sheet.right))
            f.open = null;
        else if (f.open && localY >= f.open.rect.y - 4 && localY <= f.open.rect.y + f.open.rect.h + 4) {
            zone = tabOrderZoneAt(f.open.zones, localX, within(f.open), held(f.open.zones));
        }
        else {
            f.open = null;
            zone = tabOrderZoneAt(f.zones, localX, Math.max(0, Math.min(f.height - .5, localY)), held(f.zones));
            const card = zone?.act.kind === "split" ? f.cards[zone.at] : undefined;
            if (zone && card) {
                const now = performance.now();
                if (f.hover?.id !== card.id) {
                    f.hover = { id: card.id, since: now,
                        fromAbove: before && before.card === undefined ? before.at <= zone.at
                            : before && before.card !== card.id ? before.at < zone.at
                                : localY < card.card.y + card.card.h / 2 };
                }
                const remaining = card.id === f.source.id ? 0 : SPLIT_HOVER_MS - (now - f.hover.since);
                if (remaining > 0) {
                    const tenths = Math.ceil(remaining / 100);
                    setCountdown(previous => previous?.id === card.id && previous.tenths === tenths ? previous : { id: card.id, tenths });
                    f.zone = null;
                    if (wasHover?.id !== card.id) {
                        const label = `Tab ${f.remaining.findIndex(g => g.id === card.id) + 1}`;
                        setAimed({ zone: null, next: null, label, map: null, open: null });
                        setStatus(`${panelName(f.tab)}: ${label}. Hold to split.`);
                    }
                    return;
                }
                const grown: Open = { ...openRow(card, zone.at, neededHeight(f, card), f.hover.fromAbove, f.width, MOBILE_PANEL_GAP), id: card.id, at: zone.at };
                f.open = grown;
                zone = tabOrderZoneAt(grown.zones, localX, within(grown), null);
            }
        }
        f.hover = null;
        if (wasHover)
            setCountdown(null);
        if (zone === before && f.open === wasOpen && !wasHover)
            return;
        f.zone = zone;
        if (!zone) {
            setAimed({ zone, next: null, label: "Release to cancel", map: null, open: null });
            return;
        }
        const dead = settled(f, zone);
        const label = zone.act.kind === "full" ? "This tab has four panels" : dead ? "Already here" : outcome(f, zone)!.message;
        const shown = f.open ? f.open.zones : zone.card === undefined ? [zone]
            : f.zones.filter(z => z.card === zone.card || (z.act.kind === "gap" && (z.at === zone.at || z.at === zone.at + 1)));
        setAimed({ zone, next: dead ? null : outcome(f, zone), label, open: f.open,
            map: f.group ? null : { hit: shown.indexOf(zone), zones: shown.map(z => ({ ...z, noop: settled(f, z) })) } });
        setStatus(`${panelName(f.tab)}: ${label}`);
    }
    function follow(e: PointerEvent<HTMLElement>) {
        if (lift.current?.pointerId !== e.pointerId)
            return;
        pointer.current = { x: e.clientX, y: e.clientY };
        if (frame.current !== null)
            return;
        const step = () => {
            frame.current = null;
            const sheet = root.current?.closest<HTMLElement>(".ms-inner") ?? root.current?.closest<HTMLElement>(".ms");
            if (!sheet || !lift.current)
                return;
            const r = sheet.getBoundingClientRect(), { x, y } = pointer.current;
            aim(x, y);
            const v = y < r.top + 64 ? -14 * Math.min(1, (r.top + 64 - y) / 64)
                : y > r.bottom - 64 ? 14 * Math.min(1, (y - r.bottom + 64) / 64) : 0;
            let scrolled = false;
            if (v && x >= r.left && x <= r.right) {
                const before = sheet.scrollTop;
                sheet.scrollTop += v;
                scrolled = before !== sheet.scrollTop;
            }
            if (scrolled || lift.current?.hover)
                frame.current = requestAnimationFrame(step);
        };
        frame.current = requestAnimationFrame(step);
    }
    function commit(f: Lift, next: Proposal) {
        cancel();
        remember(next.groups);
        setStatus(`${panelName(f.tab)}: ${next.message}`);
    }
    function finish() {
        const f = lift.current;
        if (f?.zone && !settled(f, f.zone))
            commit(f, outcome(f, f.zone)!);
        else
            cancel();
    }
    function keyboardPlace() {
        const f = lift.current;
        if (!f)
            return;
        const next = keyboardTarget === "new" ? newTab(f, f.baseline.length) : split(f, keyboardTarget, "root", keyboardEdge);
        if (next)
            commit(f, next);
        else
            setStatus("This tab already has four panels.");
    }
    const remove = (tab: FlatTab) => {
        cancel();
        const next = extract(groups, tab);
        onChange(next, true);
        onRemove?.(tab);
    };
    const removeGroup = (group: MobileGroup) => {
        cancel();
        onChange(groups.filter(g => g.id !== group.id), true);
        for (const stored of members(group)) {
            const tab = tabs.find(t => t.tid === stored.tid);
            if (tab)
                onRemove?.(tab);
        }
    };
    const appearance = (tab: FlatTab) => { onSelect(tab); onClose(); openPanelAppearance(tab.w, tab.tid); };
    const nudge = (group: MobileGroup, delta: number) => {
        const from = groups.findIndex(g => g.id === group.id), to = from + delta;
        if (from < 0 || to < 0 || to >= groups.length)
            return;
        const next = groups.filter(g => g.id !== group.id);
        next.splice(to, 0, group);
        remember(next);
        setStatus(`${groupName(group)}: position ${to + 1}`);
    };
    const all = groups.flatMap(members);
    const visible = lifted?.baseline || groups;
    const proposed = aimed?.next, act = aimed?.zone?.act, placing = act?.kind === "split" ? act : undefined;
    const opened = lifted ? aimed?.open ?? null : null;
    const openCard = opened ? lifted?.cards.find(c => c.id === opened.id) : undefined;
    const openLayout = proposed?.groupId === opened?.id && proposed?.layout ? proposed.layout : openCard?.layout ?? null;
    const tooltip = proposed?.gap !== undefined && lifted
        ? `Position ${proposed.groups.findIndex(g => g.id === lifted.newId) + 1}`
        : proposed && placing ? `Tab ${proposed.groups.findIndex(g => g.id === placing.group) + 1} · ${EDGE_LABEL[placing.edge]}`
            : aimed?.zone?.act.kind === "full" ? "Tab full" : aimed?.label ?? "Drag to place";
    const handTip = !!lifted && lifted.pointerId !== undefined && lifted.pointerType !== undefined && lifted.pointerType !== "mouse";
    useLayoutEffect(() => {
        if (handTip)
            placeTouchTip(tipRef.current, point.x, point.y);
    }, [handTip, point.x, point.y, tooltip, lifted]);
    return <section className="ms-sec mlp-editor" ref={root} onPointerMove={follow} onPointerUp={e => {
            if (lift.current?.pointerId === e.pointerId) {
                const origin = lift.current.pressOrigin;
                if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 1)
                    cancel();
                else {
                    aim(e.clientX, e.clientY);
                    finish();
                }
            }
        }} onPointerCancel={e => {
            if (lift.current?.pointerId === e.pointerId)
                cancel();
        }} onLostPointerCapture={() => {
            if (lift.current?.pointerId !== undefined)
                cancel();
        }}>
    <div className="mlp-head"><h3>Tab order <em className="ms-count">{groups.length}</em></h3>
      <div className="mlp-actions" role="group" aria-label="Tab arrangement actions">
        <button type="button" disabled={!canUndo || !!lifted} onClick={onUndo} aria-label="Undo arrangement" title="Undo arrangement"><WIcon d="M9 5 4 10l5 5M4 10h9a6 6 0 0 1 0 12"/><span>Undo</span></button>
        <button type="button" disabled={!!lifted || !groups.some(g => members(g).length > 1)} onClick={() => remember(all.map(seed))} title="Move each panel into its own tab"><WIcon d="M3 4h7v16H3zM14 4h7v16h-7z"/><span>Separate all</span></button>
      </div>
    </div>
    <p>Drag between tabs to reorder · Hold on a tab to combine · Up to 4 panels.</p>
    <div className={`mlp-status${lifted ? " active" : ""}`} role="status">{status || "Mobile layout preview · drag a handle to begin"}</div>
    {lifted && lifted.pointerId === undefined && <div className="mlp-keyboard">
      <label>Destination <span className="ws-select"><select aria-label="Move panel to tab" value={keyboardTarget} onChange={e => setKeyboardTarget(e.target.value)}>
        <option value="new">New tab</option>
        {visible.filter(g => lifted.remaining.some(r => r.id === g.id)).map((g, i) => <option key={g.id} value={g.id}>Tab {i + 1} · {panelName(members(g).find(t => t.tid === g.labelTid)!)}</option>)}
      </select><WIcon d={CHROME.chevron}/></span></label>
      <label>Place <span className="ws-select"><select aria-label="Panel placement" value={keyboardEdge} onChange={e => setKeyboardEdge(e.target.value as Edge)}>
        <option value="right">Right</option><option value="bottom">Below</option><option value="left">Left</option><option value="top">Above</option>
      </select><WIcon d={CHROME.chevron}/></span></label>
      <button type="button" onClick={keyboardPlace}>Place panel</button><button type="button" onClick={cancel}>Cancel move</button>
    </div>}
    <div className={`mlp-groups${lifted ? " arranging" : ""}`} ref={board} style={{ "--mlp-open-grow": `${lifted?.group ? 0 : OPEN_GROW}px` } as CSSProperties}>
      {visible.map((group, i) => {
            const title = groupTitle(group), single = members(group).length === 1;
            const layout = lifted ? lifted.remaining.find(g => g.id === group.id)?.layout || null : group.layout;
            const covered = opened?.id === group.id;
            return <Fragment key={group.id}>
          <div className="mlp-gap" data-mobile-gap={i} aria-hidden="true"/>
          
          <article data-mobile-group={group.id} data-mobile-label={panelName(title)} data-preview-rows={previewRows(group.layout)} data-drop-edge={covered ? placing?.edge : undefined} data-drop-target={covered ? placing?.target : undefined} className={`mlp-group${single ? " single" : onRemove ? " removable" : ""}${covered ? " covered" : ""}${countdown?.id === group.id ? " split-pending" : ""}`}>
            
            {!single && <button type="button" className="mlp-group-grip" aria-label={`Move the ${groupName(group)} tab`} title="Drag to move this tab" disabled={!!lifted} onPointerDown={open && !lifted ? e => grab(e, title, group) : undefined} onKeyDown={e => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                            e.preventDefault();
                            nudge(group, e.key === "ArrowUp" ? -1 : 1);
                        }
                    }}>
              <WIcon d={GRIP}/></button>}
            <MobileLayoutPreview layout={layout} tabs={tabs} shared={shared} surfaceHeight={shared && !single ? Math.ceil(Math.max(previewRows(group.layout) * PREVIEW_ROW, accessSurfaceHeight(group.layout))) : undefined} vacancy={lifted?.group?.id === group.id ? "Tab lifted" : undefined} enabled={!lifted} visible={open} onResize={next => remember(groups.map(g => g.id === group.id ? { ...g, layout: next } : g))} onGrab={grab} onPick={tab => begin(tab)} onSelect={onSelect} onAppearance={appearance} onRemove={onRemove ? remove : undefined}/>
            {!single && onRemove && <button type="button" className="mlp-group-remove" aria-label={`Remove all panels in the ${groupName(group)} tab`} title="Remove all panels in this tab" disabled={!!lifted} onClick={() => removeGroup(group)}><WIcon d={CLOSE}/></button>}
            {countdown?.id === group.id && <span className="mlp-countdown" aria-hidden="true">
              Split in <span>{(countdown.tenths / 10).toFixed(1)}s</span>
            </span>}
          </article>
        </Fragment>;
        })}
      <div className="mlp-gap last" data-mobile-gap={visible.length} aria-hidden="true"/>
      {!groups.length && <div className="ms-empty">No apps in this space yet.</div>}
      {lifted && <div className="mlp-layer" aria-hidden="true">
        {opened && openLayout && <MobileLayoutWire frame={opened.rect} surface={opened.surface} layout={openLayout} tabs={tabs} incoming={proposed?.groupId === opened.id ? lifted.tab.tid : undefined}/>}
        {proposed?.gap !== undefined && aimed?.zone?.line !== undefined && <i className="mlp-insert" style={{ top: aimed.zone.line }}/>}
        {aimed?.map && <ZoneMap map={aimed.map}/>}
      </div>}
    </div>
    {saveFailed && <div className="mlp-note" role="alert">Could not save on this device. Keep this page open to retain the preview.</div>}
    {lifted && lifted.pointerId !== undefined && createPortal(<span className="mlp-tooltip" aria-hidden="true" ref={tipRef} style={handTip ? { ...tooltipTheme, left: 0, top: 0 } : { ...tooltipTheme,
                ...(point.x < window.innerWidth / 2 ? { left: Math.max(8, Math.min(point.x + 12, window.innerWidth - 268)) }
                    : { right: Math.max(8, Math.min(window.innerWidth - point.x + 12, window.innerWidth - 268)) }),
                ...(point.y > 48 ? { bottom: Math.max(8, window.innerHeight - point.y + 12) }
                    : { top: Math.max(8, point.y + 16) }) }}>
      <span className="mlp-tooltip-name">{lifted.group ? groupName(lifted.group) : panelName(lifted.tab)}</span>
      <span className="mlp-tooltip-position">· {tooltip}</span>
    </span>, document.body)}
  </section>;
}

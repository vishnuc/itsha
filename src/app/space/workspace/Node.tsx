"use client";
import { Fragment, memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import { hasBody } from "./bodies/index.ts";
import { Gutter } from "./Gutter.tsx";
import { navbarProjectedStyle, type NavbarProjectedRect } from "./navbar-motion.ts";
import { navbarMotionRoot, navbarFlightPending, boardSettling, afterBoardMotion, boardObserverPriority } from "./board-motion.ts";
import "./mobile-live-layout.css";
import { PanelMaximiseContext } from "./PanelMaximise.tsx";
import { WidgetBody } from "./WidgetBody.tsx";
import { styleFlag } from "./style-state.ts";
import { PresentationSession } from "./presentation.tsx";
import { reuseFrostPane } from "./frost-picture.ts";
import { useDeckDragHover } from "./deck-drag-hover.ts";
import { WIcon } from "./WIcon.tsx";
import { AppArt } from "./AppArt.tsx";
import { widgetArt } from "./widget-art.ts";
import "./tab-art.css";
import { ShareTag } from "../../../local/adapters/unit_befc00792236243c.ts";
import { useIsBoardOwner } from "./space-access.ts";
import { CHROME } from "./icons.ts";
import { byKey } from "./modules.ts";
import { COMPACT_PANEL_WIDTH, WIDE_HEADER_PANEL_WIDTH, compactPanelWidth, openPanelAppearance } from "./widget-context.tsx";
import { widgetLabel, widgetIcon, useToolLabels } from "./tool-names.ts";
import { containsTid, containsUid, isPanel, type Drag, type LayoutNode, type Panel } from "./tree.ts";
import { isPublicView, publicPanelTitle, publicStyle } from "./public/public-mode.ts";
import { PUBLIC_LIMIT_PANEL, publicPanelMode } from "../../../local/adapters/unit_035c6a1d628ace41.ts";
const ModuleBody = memo(function ModuleBody({ wkey, tid, active, mobile, compact }: {
    wkey: string;
    tid: string;
    active: boolean;
    mobile: boolean;
    compact: boolean;
    labelVersion: number;
}) {
    const m = byKey(wkey);
    if (isPublicView()) {
        const mode = publicPanelMode(wkey);
        if (mode === "leave")
            return null;
        const name = widgetLabel(wkey, m?.name || wkey, tid);
        const art = widgetArt(wkey);
        const bodyKey = wkey.replace(/^affirmations(?=:|$)/, "notes");
        const label = wkey === PUBLIC_LIMIT_PANEL ? "Size limit" : /^(images|ready:image)/.test(wkey) ? "Picture" : /^(youtubes|ready:youtube)/.test(wkey) ? "Video"
            : /^(ebooks|ready:ebook)/.test(wkey) ? "Ebook" : publicPanelMode(wkey) === "placeholder" && !wkey.startsWith("embed") ? "Content hidden" : "Website";
        return <PublicPanelFrame name={name} active={active}>
      {publicPanelTitle(tid) && <div className="public-panel-title">{art ? <AppArt mode="glyph" id={art} className="tw-tab-art"/> : <WIcon d={widgetIcon(wkey, m?.icon)}/>}<span>{name}</span></div>}
      {mode === "placeholder" ? <div className="public-placeholder">{art ? <AppArt id={art}/> : <WIcon d={widgetIcon(wkey, m?.icon)}/>}<strong>{name}</strong><span>{label}</span></div>
                : <div className="public-panel-body"><WidgetBody wkey={bodyKey} tid={tid} active={active} mobile={mobile} name={name}/></div>}
    </PublicPanelFrame>;
    }
    if (hasBody(wkey))
        return <WidgetBody wkey={wkey} tid={tid} active={active} mobile={mobile} compact={compact} name={widgetLabel(wkey, m?.name || wkey, tid)}/>;
    if (!m)
        return <div className="twd"><small>{wkey} placeholder</small></div>;
    return (<div className="twd">
      <WIcon d={m.icon} className="twd-ic"/>
      <small>{m.name}</small>
    </div>);
});
function PublicPanelFrame({ name, active, children }: {
    name: string;
    active: boolean;
    children: React.ReactNode;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const panel = ref.current;
        if (!panel || !active)
            return;
        const sync = () => {
            const bars = panel.querySelectorAll<HTMLElement>(".tf-bar,.public-tool-bar");
            styleFlag(panel, "data-public-tool-bar", !!panel.querySelector(".tf-bar"));
            for (const bar of bars) {
                styleFlag(bar, "data-public-bar-action", !!bar.querySelector('.tf-menu,.tf-aside button:not([aria-label$=" options"],[aria-label="More"],[aria-label="More actions"]),.tf-aside button[aria-label="Zoom options"]'));
                styleFlag(bar, "data-public-buttons", !!bar.querySelector("button"));
            }
        };
        const observer = new MutationObserver(sync);
        observer.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label"] });
        sync();
        return () => observer.disconnect();
    }, [active]);
    return <div ref={ref} className="public-panel" aria-label={name} style={{ "--public-panel-name": JSON.stringify(name) } as CSSProperties}>{children}</div>;
}
function PanelBodySlot({ active, wkey, children, frame, projected, mobileBottom, ...props }: ComponentProps<"div"> & {
    active: boolean;
    wkey: string;
    frame?: NavbarProjectedRect;
    projected: boolean;
    mobileBottom: number;
}) {
    const root = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const pane = root.current;
        if (active && pane?.hasAttribute("data-mobile-pane"))
            reuseFrostPane(pane);
    }, [active, wkey]);
    const previous = useRef<{
        frame: NavbarProjectedRect;
        bottom: number;
    } | null>(null);
    useLayoutEffect(() => {
        if (frame)
            previous.current = { frame, bottom: mobileBottom };
    }, [frame, mobileBottom]);
    const retained = frame ? { frame, bottom: mobileBottom } : previous.current;
    const rect = projected ? retained?.frame : undefined;
    return <div {...props} ref={root} data-pane-parked={!active || undefined} data-mobile-pane={projected ? "" : undefined} data-mobile-top={rect && Math.abs(rect.y) < 1 ? "" : undefined} data-mobile-bottom={rect && retained && Math.abs(rect.y + rect.h - retained.bottom) < 1 ? "" : undefined} style={rect ? navbarProjectedStyle(rect) : undefined}>
    <PresentationSession identity={wkey} active={active}>{children}</PresentationSession>
  </div>;
}
export type NodeProps = {
    node: LayoutNode;
    onClose: (uid: string) => void;
    onCloseTab: (panelUid: string, tid: string) => void;
    onActivate: (panelUid: string, idx: number) => void;
    onAdd: (panelUid: string) => void;
    onMove: (e: ReactPointerEvent<HTMLElement>, payload: Drag) => void;
    onMovePanel: (e: ReactPointerEvent<HTMLElement>, node: Panel) => void;
    onResize: (splitUid: string, i: number, a: number, b: number) => void;
    onMax: (uid: string) => void;
    draggingTids: string[];
    maxUid: string | null;
    mobileTid: string | null;
    mobileFrames?: Record<string, NavbarProjectedRect> | null;
};
type TabHoleEntry = {
    head: HTMLElement;
    strip: HTMLElement;
};
type TabHoleMeasurement = {
    entry: TabHoleEntry;
    overflow: boolean;
    l: string | null;
    r: string | null;
};
const tabHoleDirty = new Set<TabHoleEntry>();
let tabHoleRaf = 0;
let tabHoleMicro = false;
function readTabHole(entry: TabHoleEntry): TabHoleMeasurement {
    const { head, strip } = entry;
    const overflow = strip.scrollWidth > strip.clientWidth + 1;
    const on = strip.querySelector<HTMLElement>(".tw-tab.on");
    if (!on)
        return { entry, overflow, l: null, r: null };
    const r = on.getBoundingClientRect();
    const l = r.left - head.getBoundingClientRect().left;
    return { entry, overflow, l: `${l}px`, r: `${l + r.width}px` };
}
function writeTabHole({ entry: { head }, overflow, l, r }: TabHoleMeasurement) {
    if (head.hasAttribute("data-overflow") !== overflow)
        head.toggleAttribute("data-overflow", overflow);
    if (l === null || r === null) {
        if (head.style.getPropertyValue("--ws-tab-l"))
            head.style.removeProperty("--ws-tab-l");
        if (head.style.getPropertyValue("--ws-tab-r"))
            head.style.removeProperty("--ws-tab-r");
        return;
    }
    if (head.style.getPropertyValue("--ws-tab-l") !== l)
        head.style.setProperty("--ws-tab-l", l);
    if (head.style.getPropertyValue("--ws-tab-r") !== r)
        head.style.setProperty("--ws-tab-r", r);
}
const tabHoleSettle = new WeakSet<HTMLElement>();
function flushTabHoleBatch(root?: HTMLElement, limit = Infinity) {
    const batch: TabHoleMeasurement[] = [];
    for (const entry of tabHoleDirty) {
        const shell = navbarMotionRoot(entry.head);
        if (root && shell !== root)
            continue;
        if (!root && shell && (navbarFlightPending(shell) || boardSettling(shell))) {
            deferTabHoleBatch(shell);
            continue;
        }
        tabHoleDirty.delete(entry);
        if (entry.head.isConnected && entry.strip.isConnected)
            batch.push(readTabHole(entry));
        if (batch.length >= limit)
            break;
    }
    for (const m of batch)
        writeTabHole(m);
}
function deferTabHoleBatch(root: HTMLElement) {
    if (tabHoleSettle.has(root))
        return;
    tabHoleSettle.add(root);
    afterBoardMotion(root, () => {
        tabHoleSettle.delete(root);
        flushTabHoleBatch(root, 2);
        for (const entry of tabHoleDirty)
            if (navbarMotionRoot(entry.head) === root) {
                deferTabHoleBatch(root);
                break;
            }
    }, 2);
}
function flushTabHoles() {
    if (tabHoleRaf)
        cancelAnimationFrame(tabHoleRaf);
    tabHoleRaf = 0;
    tabHoleMicro = false;
    if (tabHoleDirty.size)
        flushTabHoleBatch();
}
function queueTabHole(entry: TabHoleEntry) {
    tabHoleDirty.add(entry);
    const root = navbarMotionRoot(entry.head);
    if (root && (navbarFlightPending(root) || boardSettling(root))) {
        deferTabHoleBatch(root);
        return false;
    }
    return true;
}
function scheduleTabHole(entry: TabHoleEntry) {
    if (queueTabHole(entry) && !tabHoleRaf)
        tabHoleRaf = requestAnimationFrame(flushTabHoles);
}
function scheduleTabHoleMicro(entry: TabHoleEntry) {
    if (queueTabHole(entry) && !tabHoleMicro) {
        tabHoleMicro = true;
        queueMicrotask(flushTabHoles);
    }
}
function NodeImpl(props: NodeProps) {
    const labelVersion = useToolLabels();
    const boardOwner = useIsBoardOwner();
    const visitor = isPublicView(), framed = visitor && publicStyle() === "framed";
    const owner = !visitor && boardOwner;
    const { node, onClose, onCloseTab, onActivate, onAdd, onMove, onMovePanel, onResize, onMax, draggingTids, maxUid, mobileTid, mobileFrames } = props;
    const projected = mobileFrames != null;
    const mobileBottom = projected ? Math.max(0, ...Object.values(mobileFrames ?? {}).map(frame => frame.y + frame.h)) : 0;
    const mIdx = isPanel(node) && !projected && mobileTid ? node.tabs.findIndex((t) => t.tid === mobileTid) : -1;
    const idx = !isPanel(node) ? -1
        : mIdx >= 0 ? mIdx : Math.min(node.active ?? 0, node.tabs.length - 1);
    const shownTid = isPanel(node) ? node.tabs[idx]?.tid ?? null : null;
    const stripRef = useRef<HTMLDivElement | null>(null);
    useLayoutEffect(() => {
        if (!shownTid || projected)
            return;
        const strip = stripRef.current;
        if (!strip)
            return;
        const shell = navbarMotionRoot(strip);
        const show = () => strip.querySelector<HTMLElement>(".tw-tab.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
        return afterBoardMotion(shell, () => {
            if (strip.isConnected)
                show();
        }, -1);
    }, [shownTid, projected]);
    const headRef = useRef<HTMLElement | null>(null);
    useLayoutEffect(() => {
        const head = headRef.current, strip = stripRef.current;
        if (!head || !strip || projected)
            return;
        const entry: TabHoleEntry = { head, strip };
        scheduleTabHoleMicro(entry);
        const schedule = () => scheduleTabHole(entry);
        const ro = new ResizeObserver(schedule);
        boardObserverPriority(ro, 1);
        ro.observe(strip);
        for (const kid of strip.children)
            ro.observe(kid);
        strip.addEventListener("scroll", schedule, { passive: true });
        return () => { tabHoleDirty.delete(entry); strip.removeEventListener("scroll", schedule); ro.disconnect(); };
    }, [shownTid, projected, isPanel(node) ? node.tabs : null]);
    const tabIds = isPanel(node) ? node.tabs.map(t => t.tid) : [];
    useDeckDragHover({
        root: headRef, ids: tabIds, activeId: shownTid, attr: "data-tw-tab-tid", scroller: ".tw-tabs", within: ".tw-panel",
        disabled: tabIds.length < 2 || visitor || projected || !!mobileTid || draggingTids.length > 0,
        onSelect: tid => {
            const i = tabIds.indexOf(tid);
            if (i >= 0)
                onActivate(node.uid, i);
        },
    });
    const panelRef = useRef<HTMLElement>(null);
    const [widthBand, setWidthBand] = useState(2);
    const bandRef = useRef(2);
    const bandMeasured = useRef(false);
    const panelNode = isPanel(node);
    const hasWideHeader = isPanel(node) && node.tabs.some(t => compactPanelWidth(t.w) > COMPACT_PANEL_WIDTH);
    useLayoutEffect(() => {
        const panel = panelRef.current;
        if (!panelNode || !panel || visitor || projected)
            return;
        const shell = navbarMotionRoot(panel);
        const band = (width: number) => width < COMPACT_PANEL_WIDTH ? 0 : hasWideHeader && width < WIDE_HEADER_PANEL_WIDTH ? 1 : 2;
        const measure = (width: number) => {
            if (!width)
                return;
            bandMeasured.current = true;
            const next = band(width);
            if (bandRef.current !== next) {
                bandRef.current = next;
                setWidthBand(next);
            }
        };
        const observer = new ResizeObserver(([entry]) => {
            if (!entry)
                return;
            const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
            if (boardSettling(shell) && width && band(width) !== bandRef.current)
                flushSync(() => measure(width));
            else
                measure(width);
        });
        boardObserverPriority(observer, -1, true);
        observer.observe(panel, { box: "border-box" });
        if (!bandMeasured.current || !navbarFlightPending(shell) && !boardSettling(shell))
            measure(panel.getBoundingClientRect().width);
        return () => observer.disconnect();
    }, [panelNode, node.uid, visitor, projected, hasWideHeader]);
    const panelMaximised = maxUid === node.uid;
    const maximiseCtx = useMemo(() => (isPublicView() || projected || mobileTid ? null : { maximised: panelMaximised, toggle: () => onMax(node.uid) }), [projected, mobileTid, panelMaximised, node.uid, onMax]);
    if (isPanel(node)) {
        const cur = node.tabs[idx];
        return (<section ref={panelRef} className="tw-panel" data-single-tab={!projected && (!visitor || framed) && node.tabs.length === 1 || undefined} data-tw-uid={node.uid} data-tw-active-tid={cur.tid}>
        
        {(!visitor || framed) && <header ref={headRef} className={`tw-ph${node.tabs.length === 1 ? " one" : ""}`} data-first-active={idx === 0 || undefined} onPointerDown={(e) => {
                    if (!visitor || e.currentTarget.closest(".tw-float"))
                        onMovePanel(e, node);
                }}>
          <div className="tw-tabs" ref={stripRef}>
            {node.tabs.map((t, i) => {
                    const m = byKey(t.w);
                    const art = widgetArt(t.w);
                    return (<span key={t.tid} role="button" tabIndex={0} data-w={t.w} data-tw-tab-tid={t.tid} className={`tw-tab${i === idx ? " on" : ""}${draggingTids.includes(t.tid) ? " out" : ""}`} title={widgetLabel(t.w, m?.name || t.w, t.tid)} onPointerDown={(e) => {
                            e.stopPropagation();
                            if (!visitor)
                                onMove(e, { moveUid: node.uid, tid: t.tid, widget: t.w });
                        }} onClick={() => onActivate(node.uid, i)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onActivate(node.uid, i)}>
                  {art ? <AppArt mode="glyph" id={art} className="tw-tab-art"/> : <WIcon d={widgetIcon(t.w, m?.icon)} className="tw-tab-ic"/>}
                  <span className="tw-tab-name">{widgetLabel(t.w, m?.name || t.w, t.tid)}</span>
                  
                  {!visitor && <ShareTag tid={t.tid} wkey={t.w}/>}
                  {owner && <span className="tw-tab-x" title="Close tab" aria-label="Close tab" role="button" tabIndex={-1} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onCloseTab(node.uid, t.tid); }} onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.stopPropagation();
                                    onCloseTab(node.uid, t.tid);
                                }
                            }}>
                    <WIcon d={CHROME.close}/>
                  </span>}
                </span>);
                })}
            {owner && <button className="tw-tab-add" title="Add app to this panel" aria-label="Add app to this panel" onPointerDown={(e) => e.stopPropagation()} onClick={() => onAdd(node.uid)}>
              <WIcon d={CHROME.plus}/>
            </button>}
          </div>
          
          {!visitor && <><button className="tw-ph-max tw-ph-appearance" title="Panel appearance" aria-label="Panel appearance" onPointerDown={e => e.stopPropagation()} onClick={() => openPanelAppearance(cur.w, cur.tid)}><WIcon d={CHROME.appearance}/></button>
          <button className={`tw-ph-max${maxUid === node.uid ? " on" : ""}`} title={maxUid === node.uid ? "Restore panel" : "Maximize panel"} aria-label={maxUid === node.uid ? "Restore panel" : "Maximize panel"} aria-pressed={maxUid === node.uid} onPointerDown={(e) => e.stopPropagation()} onClick={() => onMax(node.uid)}>
            <WIcon d={maxUid === node.uid ? CHROME.shrink : CHROME.expand}/>
          </button>
          
          {maxUid !== node.uid && owner && (<button className="tw-ph-x" title="Close panel" aria-label="Close panel" onPointerDown={(e) => e.stopPropagation()} onClick={() => onClose(node.uid)}>
              <WIcon d={CHROME.close}/>
            </button>)}</>}
        </header>}
        
        <div className="tw-pb">
          {node.tabs.map((t) => {
                const frame = mobileFrames?.[t.tid];
                const active = projected ? !!frame
                    : t.tid === cur.tid && (!mobileTid || t.tid === mobileTid) && (!maxUid || node.uid === maxUid);
                return <PanelBodySlot key={t.tid} active={active} wkey={t.w} inert={!active} data-tw-tid={t.tid} projected={projected} frame={frame} mobileBottom={mobileBottom} className="tw-pb-tab">
              <PanelMaximiseContext.Provider value={maximiseCtx}>
                <ModuleBody wkey={t.w} tid={t.tid} active={active} mobile={projected} labelVersion={labelVersion} compact={projected || (!visitor && (widthBand === 0 || widthBand === 1 && compactPanelWidth(t.w) > COMPACT_PANEL_WIDTH))}/>
              </PanelMaximiseContext.Provider>
            </PanelBodySlot>;
            })}
        </div>
      </section>);
    }
    return (<div className={`tw-split ${node.dir}`} data-split={node.uid}>
      {node.kids.map((k, i) => (<Fragment key={k.uid}>
          {i > 0 && <Gutter node={node} i={i} onResize={onResize}/>}
          
          <div className="tw-cell" style={{
                flexGrow: node.sizes[i],
                ...(!projected && ((mobileTid && !containsTid(k, mobileTid)) || (maxUid && !containsUid(k, maxUid)))
                    ? { display: "none" }
                    : null),
            }}>
            <Node {...props} node={k}/>
          </div>
        </Fragment>))}
    </div>);
}
export const Node = memo(NodeImpl);

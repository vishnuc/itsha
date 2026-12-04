"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { flattenTabs, type FlatTab, type LayoutNode, type Panel } from "./tree.ts";
import { layoutRects } from "./floats.ts";
import { byKey } from "./modules.ts";
import { widgetIcon, widgetLabel } from "./tool-names.ts";
import { WIcon } from "./WIcon.tsx";
import { AppArt } from "./AppArt.tsx";
import { widgetArt } from "./widget-art.ts";
import "./tab-art.css";
import { CHROME } from "./icons.ts";
import { ShareTag } from "../../../local/adapters/unit_befc00792236243c.ts";
import { MobileLayoutDividers, MOBILE_PANEL_GAP } from "./MobileLayoutDividers.tsx";
type Box = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export const GRIP = "M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01";
export const panelId = (tid: string) => `mobile-preview-${tid}`;
export const previewTile = (tab: FlatTab): Panel => ({ t: "w", uid: panelId(tab.tid), active: 0, tabs: [{ tid: tab.tid, w: tab.w }] });
export const panelName = (tab: FlatTab) => widgetLabel(tab.w, byKey(tab.w)?.name || tab.w, tab.tid) + (tab.dup ? ` ${tab.dup}` : "");
export function compact(node: LayoutNode | null): LayoutNode | null {
    if (!node || node.t === "w")
        return node;
    const alive = node.kids.map((kid, i) => ({ node: compact(kid), size: node.sizes[i] }))
        .filter((k): k is {
        node: LayoutNode;
        size: number;
    } => !!k.node);
    if (alive.length < 2)
        return alive[0]?.node ?? null;
    const sum = alive.reduce((n, k) => n + k.size, 0);
    return { ...node, kids: alive.map(k => k.node), sizes: alive.map(k => k.size / sum * 100) };
}
export const CLOSE = "M6 6l12 12M18 6L6 18";
const tileClass = (box: {
    w: number;
    h: number;
}, actions: boolean) => (box.h < 60 ? " short" : "")
    + (box.w < (actions ? 100 : 72) ? " tiny" : box.w < (actions ? 170 : 110) ? " compact" : "");
export function MobileLayoutPreview({ layout, tabs, enabled, visible = true, surfaceHeight, shared = false, vacancy = "Panel lifted", onResize, onGrab, onPick, onSelect, onAppearance, onRemove }: {
    layout: LayoutNode | null;
    tabs: FlatTab[];
    enabled: boolean;
    visible?: boolean;
    vacancy?: string;
    shared?: boolean;
    surfaceHeight?: number;
    onResize: (layout: LayoutNode) => void;
    onGrab: (event: PointerEvent<HTMLButtonElement>, tab: FlatTab) => void;
    onPick: (tab: FlatTab) => void;
    onSelect: (tab: FlatTab) => void;
    onAppearance?: (tab: FlatTab) => void;
    onRemove?: (tab: FlatTab) => void;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [preview, setPreview] = useState<{
        base: LayoutNode;
        next: LayoutNode;
    } | null>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el || !visible)
            return;
        const read = () => {
            if (el.closest('[inert]'))
                return;
            const w = el.clientWidth, h = el.clientHeight;
            if (w && h)
                setSize(previous => previous.w === w && previous.h === h ? previous : { w, h });
        };
        const observer = new ResizeObserver(read);
        observer.observe(el);
        read();
        return () => observer.disconnect();
    }, [visible]);
    const resizing = enabled && preview?.base === layout;
    const shown = resizing ? preview.next : layout;
    const boxes = layoutRects(shown, size.w, size.h, MOBILE_PANEL_GAP);
    return <div className={`mlp-surface${resizing ? " resizing" : ""}`} ref={ref} inert={!enabled} style={surfaceHeight === undefined ? undefined : { height: surfaceHeight }}>
    {flattenTabs(shown).map(stored => {
            const tab = tabs.find(t => t.tid === stored.tid) || stored;
            const box = boxes.get(stored.panelUid), known = tabs.some(t => t.tid === tab.tid);
            if (!box)
                return null;
            const art = widgetArt(tab.w);
            return <div key={tab.tid} data-preview-tid={tab.tid} className={`mlp-tile${tileClass(box, !!(onAppearance || onRemove))}${shared ? " shared-access" : ""}`} style={{ left: box.x, top: box.y, width: box.w, height: box.h }}>
        <button type="button" className="mlp-grip" aria-label={`Arrange ${panelName(tab)}`} disabled={resizing} title="Drag to another tab or a gap" onPointerDown={enabled && !resizing ? e => onGrab(e, tab) : undefined} onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onPick(tab);
                    }
                }}>
          <WIcon d={GRIP}/>
        </button>
        <button type="button" className="mlp-open" aria-label={panelName(tab)} disabled={resizing || !known} onClick={() => onSelect(tab)} title={panelName(tab)}>
          {art ? <AppArt mode="glyph" id={art} className="tw-tab-art"/> : <WIcon d={widgetIcon(tab.w, byKey(tab.w)?.icon)}/>}<span className="mlp-panel-name">{panelName(tab)}</span>
        </button>
        {shared && <ShareTag tid={tab.tid} wkey={tab.w} rowName={panelName(tab)} disabled={resizing || !known}/>}
        {onAppearance && <button type="button" className="mlp-act" disabled={resizing || !known} title={`Appearance for ${panelName(tab)}`} onClick={() => onAppearance(tab)}><WIcon d={CHROME.appearance}/></button>}
        {onRemove && <button type="button" className="mlp-act" data-remove="" disabled={resizing || !known} title={`Close ${panelName(tab)}`} onClick={() => onRemove(tab)}><WIcon d={CLOSE}/></button>}
      </div>;
        })}
    {enabled && layout && <MobileLayoutDividers layout={layout} width={size.w} height={size.h} active={visible} onPreview={next => setPreview(next ? { base: layout, next } : null)} onCommit={onResize}/>}
    {!shown && <div className="mlp-vacancy">{vacancy}</div>}
  </div>;
}
export function MobileLayoutWire({ frame, surface, layout, tabs, incoming }: {
    frame: Box;
    surface: Box;
    layout: LayoutNode;
    tabs: FlatTab[];
    incoming?: string;
}) {
    const boxes = layoutRects(layout, surface.w, surface.h, MOBILE_PANEL_GAP);
    const at = (b: Box) => ({ left: b.x - frame.x - 1, top: b.y - frame.y - 1, width: b.w, height: b.h });
    return <div className="mlp-wire" style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }}>
    <div className="mlp-wire-surface" style={at(surface)}>
      {flattenTabs(layout).map(stored => {
            const tab = tabs.find(t => t.tid === stored.tid) || stored, tile = boxes.get(stored.panelUid);
            if (!tile)
                return null;
            const art = widgetArt(tab.w);
            return <div key={tab.tid} className={`mlp-tile${tab.tid === incoming ? " incoming" : ""}${tileClass(tile, false)}`} style={{ left: tile.x, top: tile.y, width: tile.w, height: tile.h }}>
          <span className="mlp-grip"><WIcon d={GRIP}/></span>
          <span className="mlp-open">{art ? <AppArt mode="glyph" id={art} className="tw-tab-art"/> : <WIcon d={widgetIcon(tab.w, byKey(tab.w)?.icon)}/>}<span>{panelName(tab)}</span></span>
        </div>;
        })}
    </div>
  </div>;
}

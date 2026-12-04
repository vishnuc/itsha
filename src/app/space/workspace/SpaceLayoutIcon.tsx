import { useId } from "react";
import type { FloatWin, Rect } from "./floats.ts";
import type { SpaceState } from "./space-state.ts";
import { flattenTabs, type LayoutNode } from "./tree.ts";
type PreviewCell = Rect & {
    key: string;
    tabs: number;
};
export type SpaceLayoutPreview = Pick<SpaceState, "layout" | "floats" | "mode"> & {
    view?: "deck";
};
const INNER: Rect = { x: 3.4, y: 3.4, w: 25.2, h: 17.2 };
const GAP = 1.2;
const TILE: Rect = { x: INNER.x - GAP / 2, y: INNER.y - GAP / 2, w: INNER.w + GAP, h: INNER.h + GAP };
function tiledCells(node: LayoutNode | null, rect: Rect, cells: PreviewCell[]): void {
    if (!node)
        return;
    if (node.t === "w") {
        if (rect.w > 0 && rect.h > 0)
            cells.push({ ...rect, key: node.uid, tabs: node.tabs.length });
        return;
    }
    const weights = node.kids.map((_, i) => {
        const size = node.sizes[i];
        return Number.isFinite(size) && size >= 0 ? size : 1;
    });
    const total = weights.reduce((sum, size) => sum + size, 0);
    let offset = 0;
    node.kids.forEach((child, i) => {
        const share = total > 0 ? weights[i] / total : 1 / node.kids.length;
        const childRect = node.dir === "row"
            ? { x: rect.x + offset * rect.w, y: rect.y, w: rect.w * share, h: rect.h }
            : { x: rect.x, y: rect.y + offset * rect.h, w: rect.w, h: rect.h * share };
        tiledCells(child, childRect, cells);
        offset += share;
    });
}
function floatingCells(windows: FloatWin[]): PreviewCell[] {
    const visible = windows.filter(win => [win.x, win.y, win.w, win.h].every(Number.isFinite) && win.w > 0 && win.h > 0);
    if (!visible.length)
        return [];
    const left = Math.min(0, ...visible.map(win => win.x));
    const top = Math.min(0, ...visible.map(win => win.y));
    const right = Math.max(0, ...visible.map(win => win.x + win.w));
    const bottom = Math.max(0, ...visible.map(win => win.y + win.h));
    const width = right - left;
    const height = bottom - top;
    const scale = Math.min(INNER.w / width, INNER.h / height);
    const x = INNER.x + (INNER.w - width * scale) / 2;
    const y = INNER.y + (INNER.h - height * scale) / 2;
    return visible.map(win => ({
        key: win.uid,
        tabs: win.tabs.length,
        x: x + (win.x - left) * scale,
        y: y + (win.y - top) * scale,
        w: win.w * scale,
        h: win.h * scale,
    }));
}
function deckTabCount(state: SpaceLayoutPreview): number {
    const ids = new Set(flattenTabs(state.layout).map(tab => tab.tid));
    for (const window of state.floats ?? [])
        for (const tab of window.tabs)
            ids.add(tab.tid);
    return ids.size;
}
export function SpaceLayoutIcon({ state, view, className = "" }: {
    state?: SpaceLayoutPreview;
    view?: "deck";
    className?: string;
}) {
    const cells: PreviewCell[] = [];
    const deck = (view ?? state?.view) === "deck";
    const deckCount = deck && state ? deckTabCount(state) : 0;
    const deckMarkers = Math.min(deckCount, 4);
    let floating = state?.mode === "floating";
    if (state && !deck) {
        if (floating)
            cells.push(...floatingCells(state.floats ?? []));
        else
            tiledCells(state.layout, TILE, cells);
        if (!cells.length) {
            if (floating) {
                tiledCells(state.layout, TILE, cells);
                floating = false;
            }
            else {
                cells.push(...floatingCells(state.floats ?? []));
                floating = cells.length > 0;
            }
        }
    }
    const clip = useId();
    const status = !state ? "loading" : deck ? "deck" : cells.length ? (floating ? "floating" : "tiled") : "empty";
    return (<svg className={`sl-layout-icon sl-layout-icon--${status}${className ? ` ${className}` : ""}`} viewBox="0 0 32 24" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clip}><rect x="1" y="1" width="30" height="22" rx="2.5"/></clipPath>
        
        {floating && cells.slice(0, -1).map((_, i) => (<mask key={i} id={`${clip}m${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="24">
            <rect x="0" y="0" width="32" height="24" fill="#fff" stroke="none"/>
            {cells.slice(i + 1).map(above => (<rect key={above.key} x={above.x - 1.1} y={above.y - 1.1} width={above.w + 2.2} height={above.h + 2.2} rx="1.6" fill="#000" stroke="none"/>))}
          </mask>))}
      </defs>
      
      <rect className="sl-layout-bg" x="1" y="1" width="30" height="22" rx="2.5"/>
      <g clipPath={`url(#${clip})`}>
      {deck && state ? <>
        <rect className="sl-layout-cell" x={INNER.x} y={INNER.y} width={INNER.w} height="12.4" rx="1"/>
        {deckCount > 1 && <text className="sl-layout-count" x="16" y={INNER.y + 6.2} fontSize={Math.min(8.5, 22 / (String(deckCount).length * .64))}>{deckCount}</text>}
        {Array.from({ length: deckMarkers }, (_, i) => <rect key={i} className="sl-layout-cell" x={INNER.x + i * 6.6} y={INNER.y + 12.4 + GAP} width="5.4" height={INNER.h - 12.4 - GAP} rx=".6"/>)}
      </> : cells.map((cell, index) => {
            const gap = floating ? 0 : GAP / 2;
            const width = cell.w - gap * 2, height = cell.h - gap * 2;
            const digits = String(cell.tabs).length;
            const countSize = Math.min(8, height - 2.5, (width - 2.5) / (digits * 0.64));
            return (<g key={cell.key} mask={floating && index < cells.length - 1 ? `url(#${clip}m${index})` : undefined}>
            <rect className="sl-layout-cell" x={cell.x + gap} y={cell.y + gap} width={width} height={height} rx={Math.min(floating ? 0.8 : 1, width / 4, height / 4)}/>
            
            {cell.tabs > 1 && countSize >= 5.5 && (<text className="sl-layout-count" x={cell.x + cell.w / 2} y={cell.y + cell.h / 2} fontSize={countSize}>{cell.tabs}</text>)}
          </g>);
        })}
      </g>
      <rect className="sl-layout-frame" x="1" y="1" width="30" height="22" rx="2.5"/>
    </svg>);
}

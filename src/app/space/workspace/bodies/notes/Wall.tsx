"use client";
import { memo, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { WIcon } from "../../WIcon.tsx";
import { hueHex } from "../../tool-palette.ts";
import { cardLineCap, displayTitle, hasTitle, placeCards, type Page } from "./format.ts";
import { AudioChip } from "./Player.tsx";
import { NI } from "./icons.ts";
import { Preview } from "./Preview.tsx";
export function Wall({ group, pages, cols, colWidth, gap, drafts, canEdit, onOpen, onTick, onPin, onPull, consumeClick }: {
    group: "pinned" | "others";
    pages: Page[];
    cols: number;
    colWidth: number;
    gap: number;
    drafts: Set<string>;
    canEdit: boolean;
    onOpen: (p: Page) => void;
    onTick: (p: Page, line: number) => void;
    onPin: (p: Page) => void;
    onPull?: (e: ReactPointerEvent<HTMLElement>, id: string) => void;
    consumeClick?: () => boolean;
}) {
    const key = `${cols}|${pages.map((p) => p.id).join(",")}`;
    const [placed, setPlaced] = useState(() => ({ key, cols: placeCards(pages, cols, colWidth) }));
    const current = placed.key === key ? placed.cols : placeCards(pages, cols, colWidth);
    if (placed.key !== key)
        setPlaced({ key, cols: current });
    const cap = cardLineCap(cols, colWidth);
    const root = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = root.current;
        if (!el)
            return;
        const cards = new Map<string, HTMLElement>();
        for (const child of el.children)
            if (child instanceof HTMLElement && child.dataset.wallId)
                cards.set(child.dataset.wallId, child);
        const arrange = () => {
            const heights = new Map<string, number>();
            for (const [id, slot] of cards)
                heights.set(id, slot.offsetHeight);
            let height = 0;
            current.forEach((column, c) => {
                let y = 0;
                for (const id of column) {
                    const slot = cards.get(id);
                    if (!slot)
                        continue;
                    const left = `${c * (colWidth + gap)}px`, top = `${y}px`;
                    if (slot.style.left !== left)
                        slot.style.left = left;
                    if (slot.style.top !== top)
                        slot.style.top = top;
                    const bottom = y + (heights.get(id) ?? 0);
                    height = Math.max(height, bottom);
                    y = bottom + gap;
                }
            });
            const nextHeight = `${height}px`;
            if (el.style.height !== nextHeight)
                el.style.height = nextHeight;
        };
        arrange();
        const observer = new ResizeObserver(arrange);
        for (const slot of cards.values())
            observer.observe(slot);
        return () => observer.disconnect();
    }, [current, colWidth, gap, pages]);
    return (<div ref={root} className="wn-masonry wn-flat-wall" data-wall-group={group}>
      {pages.map(p => <div key={p.id} className="wn-wall-slot" data-wall-id={p.id} style={{ width: Math.max(0, colWidth) }}>
        <Card page={p} cap={cap} colWidth={colWidth} draft={drafts.has(p.id)} canEdit={canEdit} onOpen={onOpen} onTick={onTick} onPin={onPin} onPull={onPull} consumeClick={consumeClick}/>
      </div>)}
    </div>);
}
const Card = memo(function Card({ page, cap, colWidth, draft, canEdit, onOpen, onTick, onPin, onPull, consumeClick }: {
    page: Page;
    cap: number;
    colWidth: number;
    draft: boolean;
    canEdit: boolean;
    onOpen: (p: Page) => void;
    onTick: (p: Page, line: number) => void;
    onPin: (p: Page) => void;
    onPull?: (e: ReactPointerEvent<HTMLElement>, id: string) => void;
    consumeClick?: () => boolean;
}) {
    const titled = hasTitle(page.text);
    const title = displayTitle(page);
    const bare = !page.text.trim();
    const hex = hueHex(page.colour);
    const inner = colWidth - 28;
    return (<div className={`wn-card${page.pinned ? " pinned" : ""}`} data-hue={hex ? "" : undefined} data-titled={titled || (bare && !!page.audio) || undefined} style={hex ? ({ ["--wn-hue" as string]: hex } as CSSProperties) : undefined} data-list-row="" data-id={page.id} data-list-depth="0" onPointerDown={onPull ? e => {
            if ((e.target as Element).closest('.wn-card-open'))
                return;
            onPull(e, page.id);
        } : undefined} onClickCapture={(e) => {
            if (consumeClick?.()) {
                e.preventDefault();
                e.stopPropagation();
            }
        }}>
      
      <span data-list-text="" hidden>{bare && page.audio ? "Voice note" : title}</span>
      <button type="button" className="wn-card-open" data-view-control aria-label={`Open ${title}`} onClick={() => onOpen(page)} onPointerDown={onPull ? (e) => onPull(e, page.id) : undefined}/>
      {(titled || (bare && page.audio)) && <div className="wn-card-t">{bare ? "Voice note" : title}</div>}
      {page.audio && <AudioChip audio={page.audio} label={title}/>}
      <div className="wn-card-b">
        <Preview text={page.text} from={titled ? 1 : 0} cap={cap} chars={Math.floor(inner / 6.9)} onTick={canEdit ? (i) => (draft ? onOpen(page) : onTick(page, i)) : undefined}/>
      </div>
      {draft && <div className="wn-card-f"><span className="wn-card-draft" title="Unsaved changes on this device">Draft</span></div>}
      {canEdit && <button type="button" className="wn-card-pin" aria-pressed={!!page.pinned} title={page.pinned ? "Unpin" : "Pin"} aria-label={page.pinned ? `Unpin ${title}` : `Pin ${title}`} onClick={() => onPin(page)}><WIcon d={NI.pin}/></button>}
    </div>);
});

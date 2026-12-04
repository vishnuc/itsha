"use client";
import { useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { WIcon } from "../../WIcon.tsx";
import { hueHex } from "../../tool-palette.ts";
import { dateGroup, displayTitle, previewText, rowDate, withoutEmptyFields, type NoteSort, type Page } from "./format.ts";
import { clock } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { clippingPreview } from "./Source.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { NI } from "./icons.ts";
export function PageList({ pages, sort, openId, drafts, now, onOpen, onPull, consumeClick, sources = false, bounded = false }: {
    sources?: boolean;
    bounded?: boolean;
    pages: Page[];
    sort: NoteSort;
    openId: string | null;
    drafts: Set<string>;
    now: number;
    onOpen: (p: Page) => void;
    onPull?: (e: ReactPointerEvent<HTMLElement>, id: string) => void;
    consumeClick?: () => boolean;
}) {
    const [limit, setLimit] = useState(40);
    useEffect(() => { setLimit(40); }, [sort, pages.length]);
    const ordered = [...pages.filter(page => page.pinned), ...pages.filter(page => !page.pinned)];
    const visible = bounded ? ordered.slice(0, limit) : ordered;
    const groups: {
        name: string;
        rows: Page[];
    }[] = [];
    const push = (name: string, p: Page) => {
        const g = groups[groups.length - 1];
        if (g && g.name === name)
            g.rows.push(p);
        else
            groups.push({ name, rows: [p] });
    };
    for (const p of visible.filter((x) => x.pinned))
        push("Pinned", p);
    for (const p of visible.filter((x) => !x.pinned)) {
        push(sort === "title" ? (groups.length ? "Notes" : "") : dateGroup(sort === "created" ? p.createdAt : p.updatedAt, now), p);
    }
    return (<div className="wn-list" role="list">
      {groups.map((g, gi) => (<section key={`${g.name}:${gi}`} className="wn-group" aria-label={g.name || "Notes"}>
          {g.name && <h3 className="wn-group-h">{g.name}</h3>}
          <div className="wn-group-rows">
            {g.rows.map((p) => {
                const hex = hueHex(p.colour);
                const preview = sources ? clippingPreview(p.text) || previewText(withoutEmptyFields(p.text)) : previewText(p.text);
                return (<button key={p.id} type="button" role="listitem" data-view-control className={`wn-row${p.id === openId ? " on" : ""}`} data-list-row="" data-id={p.id} data-list-depth="0" onPointerDown={onPull ? (e) => onPull(e, p.id) : undefined} onClickCapture={(e) => {
                        if (consumeClick?.()) {
                            e.preventDefault();
                            e.stopPropagation();
                        }
                    }} aria-current={p.id === openId ? "true" : undefined} onClick={() => onOpen(p)}>
                  <span className="wn-row-t">
                    {hex && <i className="wn-row-dot" style={{ ["--wn-hue" as string]: hex } as CSSProperties} aria-hidden="true"/>}
                    <span data-list-text="">{displayTitle(p)}</span>
                    {p.pinned && <WIcon d={NI.pin} className="wn-row-pin"/>}
                  </span>
                  <span className="wn-row-s">
                    <time>{rowDate(sort === "created" ? p.createdAt : p.updatedAt, now)}</time>
                    {drafts.has(p.id) && <b className="wn-row-draft">Draft</b>}
                    {p.audio && p.text.trim() && <span className="wn-row-audio"><WIcon d={NI.mic}/>{clock(p.audio.ms / 1000)}</span>}
                    <span>{preview || (p.audio ? "Recording" : "No additional text")}</span>
                  </span>
                </button>);
            })}
          </div>
        </section>))}
      {bounded && visible.length < pages.length && <button type="button" className="wn-sheet-action wn-list-more" {...keepKeyboard} onClick={() => setLimit(value => value + 40)}>Show more ({pages.length - visible.length})</button>}
    </div>);
}

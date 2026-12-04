"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { IconBtn, SK } from "../../studio/Studio.tsx";
import type { SlidesDoc } from "./model.ts";
import SlideView from "./SlideView.tsx";
export default function SlideList({ doc, selected, canEdit, reordering, select, move, duplicate, remove }: {
    doc: SlidesDoc;
    selected?: string;
    canEdit: boolean;
    reordering: boolean;
    select: (id: string) => void;
    move: (id: string, target: string) => void;
    duplicate: (id: string) => void;
    remove: (id: string) => void;
}) {
    const root = useRef<HTMLDivElement>(null), drag = useRef<{
        id: string;
        pointer: number;
        x: number;
        y: number;
        active: boolean;
        touch: boolean;
        target: string;
        element: HTMLElement;
    } | null>(null);
    const suppress = useRef(false);
    const [dragging, setDragging] = useState(""), [over, setOver] = useState("");
    const clear = () => { drag.current = null; setDragging(""); setOver(""); };
    useEffect(() => {
        if (!canEdit || !reordering) {
            drag.current = null;
            setDragging("");
            setOver("");
        }
    }, [canEdit, reordering]);
    function start(e: PointerEvent<HTMLButtonElement>, id: string) {
        if (!canEdit || !e.isPrimary || e.button !== 0 || e.pointerType !== "mouse" && !reordering)
            return;
        const current = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, active: false, touch: e.pointerType !== "mouse", target: id, element: e.currentTarget };
        drag.current = current;
        suppress.current = false;
        current.element.setPointerCapture(current.pointer);
    }
    function track(e: PointerEvent<HTMLButtonElement>) {
        const current = drag.current;
        if (!current || current.pointer !== e.pointerId)
            return;
        if (!current.active && Math.hypot(e.clientX - current.x, e.clientY - current.y) > (current.touch ? 10 : 7)) {
            current.active = true;
            current.element.setPointerCapture(e.pointerId);
            setDragging(current.id);
        }
        if (!current.active)
            return;
        e.preventDefault();
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-sld-id]");
        if (target && root.current?.contains(target)) {
            current.target = target.dataset.sldId!;
            setOver(current.target);
        }
        const el = root.current;
        if (el) {
            const b = el.getBoundingClientRect();
            el.scrollBy({ left: e.clientX < b.left + 28 ? -18 : e.clientX > b.right - 28 ? 18 : 0, top: e.clientY < b.top + 28 ? -18 : e.clientY > b.bottom - 28 ? 18 : 0 });
        }
    }
    function finish(e: PointerEvent<HTMLButtonElement>) {
        const current = drag.current;
        if (current?.pointer === e.pointerId && current.active) {
            suppress.current = true;
            if (current.target !== current.id)
                move(current.id, current.target);
        }
        if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        clear();
    }
    return <div className="sld-list" data-bar-glass="" ref={root} aria-label="Slides" data-reorder={reordering || undefined}>
    {doc.slides.map((slide, index) => <section className="sld-thumb" key={slide.id} data-sld-id={slide.id} data-selected={slide.id === selected || undefined} data-moving={slide.id === dragging || undefined} data-over={!!dragging && over === slide.id || undefined}>
      <button type="button" className="sld-thumb-select" aria-current={slide.id === selected ? "true" : undefined} aria-label={`Slide ${index + 1}: ${slide.title || "Untitled"}`} onClick={e => {
                if (suppress.current && e.detail !== 0) {
                    suppress.current = false;
                    return;
                }
                suppress.current = false;
                select(slide.id);
            }} onPointerDown={e => start(e, slide.id)} onPointerMove={track} onPointerUp={finish} onPointerCancel={clear} onLostPointerCapture={clear} onDragStart={e => e.preventDefault()} onContextMenu={e => {
                if (drag.current?.active)
                    e.preventDefault();
            }}>
        <SlideView doc={doc} slide={slide} thumbnail/><span>{index + 1}. {slide.title || "Untitled"}</span>
      </button>
      {canEdit && <div className="sld-thumb-actions">
        <IconBtn icon={SK.up} disabled={index === 0} label={`Move slide ${index + 1} up`} onClick={() => move(slide.id, doc.slides[index - 1].id)}/>
        <IconBtn icon={SK.down} disabled={index === doc.slides.length - 1} label={`Move slide ${index + 1} down`} onClick={() => move(slide.id, doc.slides[index + 1].id)}/>
        <IconBtn icon={"M8 8h13v13H8zM3 16V3h13"} disabled={doc.slides.length >= 40} label={`Duplicate slide ${index + 1}`} onClick={() => duplicate(slide.id)}/>
        <IconBtn icon={SK.trash} label={`Delete slide ${index + 1}`} onClick={() => remove(slide.id)}/>
      </div>}
    </section>)}
    {!doc.slides.length && <p className="mk-note">No slides yet.</p>}
  </div>;
}

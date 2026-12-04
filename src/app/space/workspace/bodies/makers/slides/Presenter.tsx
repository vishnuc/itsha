"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../../widget-context.tsx";
import { isPublicView } from "../../../public/public-mode.ts";
import { BACK_LAYER, useBack } from "../../../back-stack.ts";
import { isTyping, SwitchRow } from "../../others/ui.tsx";
import { IconBtn, Progress, SK } from "../../studio/Studio.tsx";
import type { SlidesDoc } from "./model.ts";
import SlideView from "./SlideView.tsx";
export default function Presenter({ doc, initial, onClose }: {
    doc: SlidesDoc;
    initial: number;
    onClose: () => void;
}) {
    const widget = useWidget(), root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(initial), [notes, setNotes] = useState(false), [width, setWidth] = useState(1);
    const swipe = useRef<{
        id: number;
        x: number;
        y: number;
        touch: boolean;
    } | null>(null);
    const current = Math.min(Math.max(0, index), doc.slides.length - 1), slide = doc.slides[current];
    const step = (delta: number) => setIndex(old => Math.min(doc.slides.length - 1, Math.max(0, old + delta)));
    useBack(!!widget?.active, onClose, BACK_LAYER.page);
    useEffect(() => {
        const el = stage.current;
        if (!el)
            return;
        const measure = () => setWidth(Math.max(1, Math.min(el.clientWidth - 24, (el.clientHeight - 24) * (doc.ratio === "16:9" ? 16 / 9 : 4 / 3))));
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [doc.ratio]);
    useEffect(() => {
        const el = root.current;
        el?.focus({ preventScroll: true });
        const key = (e: KeyboardEvent) => {
            if (widget?.active === false || isTyping(e.target) || !el?.contains(document.activeElement))
                return;
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopImmediatePropagation();
                onClose();
            }
            else if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) {
                e.preventDefault();
                e.stopImmediatePropagation();
                step(e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1);
            }
        };
        window.addEventListener("keydown", key, true);
        return () => window.removeEventListener("keydown", key, true);
    }, [widget?.active, doc.slides.length, onClose]);
    if (!slide)
        return null;
    return <div className="sld-presenter" data-bar-scroll={isPublicView() ? undefined : "safe"} ref={root} tabIndex={-1} role="region" aria-label="Presentation">
    <div className="sld-present-head"><span>{doc.title}</span><IconBtn icon={SK.close} label="Exit" onClick={onClose}/></div>
    <div className="sld-present-stage" ref={stage} onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0)
                return;
            swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse" };
            if (e.pointerType !== "mouse")
                e.currentTarget.setPointerCapture(e.pointerId);
        }} onPointerCancel={() => { swipe.current = null; }} onPointerUp={e => {
            const start = swipe.current;
            swipe.current = null;
            if (!start || start.id !== e.pointerId || e.button !== 0)
                return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (start.touch && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                step(dx < 0 ? 1 : -1);
                return;
            }
            if (Math.hypot(dx, dy) > 12)
                return;
            const bounds = e.currentTarget.getBoundingClientRect();
            step(e.clientX < bounds.left + bounds.width * .3 ? -1 : 1);
        }}><div className="sld-present-fit" style={{ width }}><SlideView doc={doc} slide={slide}/></div></div>
    <Progress label="Presentation progress" value={(current + 1) / doc.slides.length}/>
    <div className="sld-present-controls"><IconBtn icon={SK.left} label="Previous" disabled={current === 0} onClick={() => step(-1)}/><span aria-live="polite">{current + 1} / {doc.slides.length}</span><IconBtn icon={SK.right} label="Next" disabled={current === doc.slides.length - 1} onClick={() => step(1)}/></div>
    {!isPublicView() && <SwitchRow label="Speaker notes" on={notes} onChange={setNotes}/>}
    {!isPublicView() && notes && <div className="sld-speaker">{slide.notes || "No speaker notes for this slide."}</div>}
  </div>;
}

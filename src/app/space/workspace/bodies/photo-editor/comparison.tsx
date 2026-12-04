"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { renderPhoto } from "./engine.ts";
import { clamp, freshEdit, type Edit } from "./model.ts";
import type { Photo } from "./session.ts";
export const beforeEdit = (edit: Edit): Edit => ({ ...freshEdit(), geometry: edit.geometry, scaleX: edit.scaleX, scaleY: edit.scaleY });
export function Comparison({ source, photo, edit, width, height }: {
    source: ImageBitmap;
    photo: Photo;
    edit: Edit;
    width: number;
    height: number;
}) {
    const canvas = useRef<HTMLCanvasElement>(null), root = useRef<HTMLDivElement>(null), dragging = useRef(false);
    const [position, setPosition] = useState(50), [ready, setReady] = useState(false), [error, setError] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        setReady(false);
        setError(false);
        const scale = Math.min(2, Math.sqrt(2000000 / (width * height)));
        void renderPhoto(source, photo.width, photo.height, beforeEdit(edit), { width: width * scale, height: height * scale, signal: controller.signal }).then(result => {
            if (!controller.signal.aborted && canvas.current) {
                canvas.current.width = result.width;
                canvas.current.height = result.height;
                canvas.current.getContext("2d")?.drawImage(result, 0, 0);
                setReady(true);
            }
            result.width = 1;
            result.height = 1;
        }).catch(() => {
            if (!controller.signal.aborted)
                setError(true);
        });
        return () => controller.abort();
    }, [source, photo, edit.geometry, edit.scaleX, edit.scaleY, width, height]);
    function move(event: PointerEvent) {
        if (!dragging.current)
            return;
        event.preventDefault();
        event.stopPropagation();
        const box = root.current?.getBoundingClientRect();
        if (box)
            setPosition(clamp((event.clientX - box.left) / box.width * 100, 0, 100));
    }
    return <div ref={root} className="pe-comparison" onPointerMove={move} onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }} onLostPointerCapture={() => { dragging.current = false; }}>
    <canvas ref={canvas} className="pe-before" style={{ clipPath: `inset(0 ${100 - position}% 0 0)`, visibility: ready ? "visible" : "hidden" }} aria-label="Before color adjustments, same crop" role="img"/>
    {ready && <>
      <span className="pe-compare-caption pe-caption-before">Before</span><span className="pe-compare-caption pe-caption-after">After</span>
      <button type="button" className="pe-split-handle" style={{ left: `${position}%` }} role="slider" aria-label="Before and after divider" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(position)} aria-valuetext={`${Math.round(position)}% before`} onPointerDown={event => {
                if (event.button || !event.isPrimary)
                    return;
                event.preventDefault();
                event.stopPropagation();
                dragging.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
            }} onKeyDown={event => {
                const next = event.key === "ArrowLeft" ? position - 2 : event.key === "ArrowRight" ? position + 2 : event.key === "Home" ? 0 : event.key === "End" ? 100 : null;
                if (next !== null) {
                    event.preventDefault();
                    event.stopPropagation();
                    setPosition(clamp(next, 0, 100));
                }
            }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4m8-8 4 4-4 4M12 5v14"/></svg></button></>}
    {!ready && <span className="pe-compare-caption" role={error ? "alert" : "status"}>{error ? "Comparison unavailable. Choose Before to compare." : "Preparing comparison…"}</span>}
  </div>;
}
export function DelayedStatus({ text }: {
    text: string;
}) {
    const [shown, setShown] = useState(false);
    useEffect(() => { const timer = setTimeout(() => setShown(true), 180); return () => clearTimeout(timer); }, []);
    return shown ? <span className="pe-stage-status" role="status">{text}</span> : null;
}

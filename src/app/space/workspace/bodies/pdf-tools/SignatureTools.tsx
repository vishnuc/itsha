"use client";
import { useRef, useState, type PointerEvent } from "react";
import { Btn, Card, IconBtn, Section, SK, Slider } from "../studio/Studio.tsx";
import { dimensions, type Ink, type Page } from "./engine.ts";
export function SignatureDrawing({ strokes }: {
    strokes: Ink["strokes"];
}) {
    return <svg viewBox="0 0 600 180" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {strokes.map((stroke, i) => <path key={i} d={stroke.map(([x, y], n) => `${n ? "L" : "M"}${x} ${y}`).join(" ")}/>)}
  </svg>;
}
export default function SignatureTools({ ink, onInk, page, disabled, onPlace, onRemove }: {
    ink: Ink;
    onInk: (ink: Ink) => void;
    page?: Page;
    disabled: boolean;
    onPlace: () => void;
    onRemove: () => void;
}) {
    const active = useRef<{
        pointer: number;
        points: number[][];
    } | null>(null), [stroke, setStroke] = useState<number[][]>([]);
    function point(e: PointerEvent<SVGSVGElement>) {
        const r = e.currentTarget.getBoundingClientRect();
        return [Math.max(0, Math.min(600, (e.clientX - r.left) / r.width * 600)), Math.max(0, Math.min(180, (e.clientY - r.top) / r.height * 180))];
    }
    function finish(e: PointerEvent<SVGSVGElement>, cancel = false) {
        if (active.current?.pointer !== e.pointerId)
            return;
        const points = active.current.points;
        active.current = null;
        setStroke([]);
        if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        if (!cancel && points.length > 1)
            onInk({ ...ink, strokes: [...ink.strokes, points] });
    }
    const [w, h] = page ? dimensions(page) : [595, 842], maxY = Math.max(0, 1 - ink.width * w * .3 / h);
    return <>
    <Section title="Draw signature"><Card><div className="pt-sign-pad">
      <svg viewBox="0 0 600 180" role="img" aria-label="Signature drawing area" preserveAspectRatio="none" onPointerDown={e => {
            if (disabled || !e.isPrimary || e.button !== 0 || ink.strokes.length >= 40)
                return;
            e.stopPropagation();
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            active.current = { pointer: e.pointerId, points: [point(e)] };
            setStroke(active.current.points);
        }} onPointerMove={e => {
            const current = active.current;
            if (!current || current.pointer !== e.pointerId)
                return;
            e.stopPropagation();
            e.preventDefault();
            if (current.points.length >= 1000)
                return;
            const p = point(e), last = current.points[current.points.length - 1];
            if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1)
                return;
            current.points = [...current.points, p];
            setStroke(current.points);
        }} onPointerUp={e => finish(e)} onPointerCancel={e => finish(e, true)} onLostPointerCapture={() => { active.current = null; setStroke([]); }}>
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {[...ink.strokes, ...(stroke.length ? [stroke] : [])].map((points, i) => <path key={i} d={points.map(([x, y], n) => `${n ? "L" : "M"}${x} ${y}`).join(" ")}/>)}
        </g>
      </svg>
      {!ink.strokes.length && !stroke.length && <span>Draw with a finger, pen or mouse</span>}
    </div><div className="pt-sign-actions">
      <IconBtn icon={SK.undo} label="Undo signature stroke" disabled={disabled || !ink.strokes.length} onClick={() => onInk({ ...ink, strokes: ink.strokes.slice(0, -1) })}/>
      <Btn tone="ghost" disabled={disabled || !ink.strokes.length} onClick={() => onInk({ ...ink, strokes: [] })}>Clear drawing</Btn>
    </div></Card></Section>
    {ink.strokes.length >= 40 && <p className="stu-note">The drawing has 40 strokes. Undo a stroke or clear it to draw again.</p>}
    <Section title="Position on preview page"><Card>
      <Slider label="Width" min={10} max={70} value={Math.round(ink.width * 100)} format={n => `${n}%`} disabled={disabled} onChange={n => { const width = n / 100; onInk({ ...ink, width, x: Math.min(ink.x, 1 - width), y: Math.min(ink.y, Math.max(0, 1 - width * w * .3 / h)) }); }}/>
      <Slider label="From left" min={0} max={Math.floor((1 - ink.width) * 100)} value={Math.round(ink.x * 100)} format={n => `${n}%`} disabled={disabled} onChange={n => onInk({ ...ink, x: n / 100 })}/>
      <Slider label="From top" min={0} max={Math.floor(maxY * 100)} value={Math.round(Math.min(maxY, ink.y) * 100)} format={n => `${n}%`} disabled={disabled} onChange={n => onInk({ ...ink, y: n / 100 })}/>
    </Card></Section>
    <div className="pt-sign-actions"><Btn disabled={disabled || !page || !ink.strokes.length} onClick={onPlace}>Place signature</Btn>
      <IconBtn icon={SK.trash} label="Remove last signature on this page" disabled={disabled || !page?.ink?.length} onClick={onRemove}/></div>
    <p className="stu-note">A visual signature, not a certificate signature. Files and drawings stay on this device.</p>
  </>;
}
